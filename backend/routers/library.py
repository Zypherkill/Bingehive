from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from routers import anime
from sqlalchemy.orm import Session
from database import get_db
from models import Anime, LibraryEntry, LibraryStatus, UserAnimeData
from core.dependencies import get_current_user
from pydantic import BaseModel, Field, field_validator
from services.anime_client import get_anime_details
import random
from core.websockets_manager import manager

router = APIRouter(prefix="/library",tags=["library"])

class AddAnimeRequest(BaseModel):
    mal_id: int

class TopAnimeResponse(BaseModel):
    title: str
    title_en: str | None
    rating: float
    image_url: str | None

    class Config:
        from_attributes = True

def compact_queue(db: Session):
    db.flush()
    entries = (
        db.query(LibraryEntry)
        .filter(LibraryEntry.queue_position.isnot(None))
        .order_by(LibraryEntry.queue_position)
        .all()
    )
    for i, entry in enumerate(entries, start=1):
        entry.queue_position = i

@router.post("/add")
async def add_anime(request: AddAnimeRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):

    anime_data = await get_anime_details(request.mal_id)
    if anime_data is None:
        raise HTTPException(status_code=503, detail="Could not fetch anime data from Jikan")


    try:
        id = anime_data["id"]
        title = anime_data["title"]
        title_en = anime_data.get("alternative_titles", {}).get("en")
        image_url = anime_data.get("main_picture", {}).get("medium")
        synopsis = anime_data.get("synopsis")
        episodes = anime_data.get("num_episodes")
        mean_score = anime_data.get("mean")

        anime = db.query(Anime).filter(Anime.id == request.mal_id).first()
        if not anime:
            anime = Anime(
                id=id,
                title=title,
                title_en=title_en,
                image_url=image_url,
                synopsis=synopsis,
                episodes=episodes,
                mean_score=mean_score
                )
            db.add(anime)
            db.commit()
            db.refresh(anime)
        
        existing = db.query(LibraryEntry).filter(LibraryEntry.anime_id == id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Anime already exists in the library")

        entry = LibraryEntry(
            anime_id=id,
            status=LibraryStatus.plan_to_watch,
            added_by=current_user.id,
            updated_by=current_user.id
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        await manager.broadcast({"type": "anime_added", "anime_id": id})
        return entry
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error adding anime: {e}")


@router.get("/")
def get_library(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    results = db.query(LibraryEntry, Anime).join(Anime, LibraryEntry.anime_id == Anime.id).all()
    return [
        {
            "id": str(entry.id),
            "anime_id": entry.anime_id,
            "status": entry.status,
            "added_by": str(entry.added_by),
            "updated_by": str(entry.updated_by),
            "created_at": entry.created_at,
            "updated_at": entry.updated_at,
            "queue_position": entry.queue_position,
            "anime": {
                "id": anime.id,
                "title": anime.title,
                "title_en": anime.title_en,
                "image_url": anime.image_url,
                "synopsis": anime.synopsis,
                "episodes": anime.episodes,
                "mean_score": anime.mean_score,
            }
        }
        for entry, anime in results
    ]

class UpdateStatusRequest(BaseModel):
    status: LibraryStatus

@router.patch("/{anime_id}/status")
async def update_status(anime_id: int, request: UpdateStatusRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == anime_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Anime not found in the library")
    
    if request.status == LibraryStatus.watching:
        existing_watching = db.query(LibraryEntry).filter(
            LibraryEntry.status == LibraryStatus.watching,
            LibraryEntry.anime_id != anime_id
        ).first()
        if existing_watching:
            raise HTTPException(
                status_code=409,
                detail={"message": "Another anime is being watched", "existing_anime_id": existing_watching.anime_id}
            )
    was_queued = entry.queue_position is not None
    if was_queued and request.status != LibraryStatus.plan_to_watch:
        entry.queue_position = None
        compact_queue(db)
    
    entry.status = request.status
    entry.updated_by = current_user.id
    db.commit()
    db.refresh(entry)
    await manager.broadcast({"type": "status_changed", "anime_id": anime_id, "status": request.status})
    if was_queued and entry.queue_position is None:
        await manager.broadcast({"type": "queue_changed"})
    return entry

class SwapWatchingRequest(BaseModel):
    new_watching_id: int
    old_anime_new_status: LibraryStatus

@router.post("/swap-watching")
async def swap_watching(request: SwapWatchingRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    old_entry = db.query(LibraryEntry).filter(LibraryEntry.status == LibraryStatus.watching).first()
    if old_entry:
        old_entry.status = request.old_anime_new_status
        old_entry.updated_by = current_user.id

    new_entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == request.new_watching_id).first()
    was_queued = new_entry.queue_position is not None
    if was_queued:
        new_entry.queue_position = None
        compact_queue(db)
    new_entry.status = LibraryStatus.watching
    new_entry.updated_by = current_user.id

    db.commit()
    await manager.broadcast({"type": "status_changed", "anime_id": request.new_watching_id, "status": "watching"})
    if old_entry:
        await manager.broadcast({"type": "status_changed", "anime_id": old_entry.anime_id, "status": request.old_anime_new_status})
    if was_queued:
        await manager.broadcast({"type": "queue_changed"})
    return {"detail": "Swapped"}

class UserDataRequest(BaseModel):
    rating: float | None = Field(None, ge=0.5, le=10.0)
    notes: str | None = None

    @field_validator("rating")
    @classmethod
    def rating_must_be_half_step(cls, value):
        if value is None:
            return value
        if (value * 2) % 1 != 0:
            raise ValueError("Rating must be in steps of 0.5")
        return value

@router.patch("/{anime_id}/userdata")
async def update_user_data(anime_id: int, request: UserDataRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if request.rating is not None and (request.rating < 0.5 or request.rating > 10.0):
        raise HTTPException(status_code=400, detail=f"Rating must be between 0.5 and 10.0, got {round(request.rating, 1)}")
    
    entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == anime_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Anime not found in the library")
    user_data = db.query(UserAnimeData).filter(UserAnimeData.anime_id == anime_id, UserAnimeData.user_id == current_user.id).first()
    if not user_data:
        user_data = UserAnimeData(
            anime_id=anime_id,
            user_id=current_user.id,
            rating=request.rating,
            notes=request.notes
        )
        db.add(user_data)
    else:
        if request.rating is not None:
            user_data.rating = request.rating
        if request.notes is not None:
            user_data.notes = request.notes
    db.commit()
    db.refresh(user_data)
    await manager.broadcast({"type": "userdata_changed", "anime_id": anime_id})
    return user_data

@router.get("/{anime_id}/userdata")
def get_user_data(anime_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    user_data = db.query(UserAnimeData).filter(UserAnimeData.anime_id == anime_id, UserAnimeData.user_id == current_user.id).first()
    if not user_data:
        return
    return user_data

@router.delete("/{anime_id}")
async def remove_anime(anime_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == anime_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Anime not found in the library")
    
    was_queued = entry.queue_position is not None
    db.delete(entry)
    compact_queue(db)
    db.commit()
    if was_queued:
        await manager.broadcast({"type": "queue_changed"})
    await manager.broadcast({"type": "anime_removed", "anime_id": anime_id})
    return {"detail": "Anime removed from library"}


class AddCustomAnimeRequest(BaseModel):
    title: str
    image_url: str = None
    synopsis: str = None
    episodes: int = None
    mean_score: float = None

@router.post("/add-custom")
async def add_custom_anime(request: AddCustomAnimeRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    custom_id = -random.randint(1, 999999)
    while db.query(Anime).filter(Anime.id == custom_id).first():
        custom_id = -random.randint(1, 999999)

    anime = Anime(
            id=custom_id,
            title=request.title,
            image_url=request.image_url,
            synopsis=request.synopsis,
            episodes=request.episodes,
            mean_score=request.mean_score
            )
    db.add(anime)
    db.commit()
    db.refresh(anime)
        
    existing = db.query(LibraryEntry).filter(LibraryEntry.anime_id == custom_id).first()
    if existing:
        raise HTTPException(status_code=409, detail="Anime already exists in the library")

    entry = LibraryEntry(
            anime_id=custom_id,
            status=LibraryStatus.plan_to_watch,
            added_by=current_user.id,
            updated_by=current_user.id
        )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    await manager.broadcast({"type": "anime_added", "anime_id": custom_id})
    return entry

@router.get("/topAnime", response_model=list[TopAnimeResponse])
async def get_top_anime(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rating_subquery = db.query(
        UserAnimeData.anime_id,
        func.avg(UserAnimeData.rating).label("avg_rating"),
        func.count(UserAnimeData.rating).label("rating_count")
    ).group_by(UserAnimeData.anime_id).subquery()
    
    top_anime = db.query(
        Anime.id,
        Anime.title,
        Anime.title_en,
        Anime.image_url,
        func.round(rating_subquery.c.avg_rating, 2).label("rating")
    ).join(
        rating_subquery, Anime.id == rating_subquery.c.anime_id
    ).filter(
        rating_subquery.c.rating_count >= 2
    ).order_by(
        func.round(rating_subquery.c.avg_rating, 2).desc(),
        Anime.title.asc()
    ).limit(10).all()
    
    return top_anime


@router.post("/queue/{anime_id}")
async def add_to_queue(anime_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == anime_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Library entry not found")
    if entry.status != LibraryStatus.plan_to_watch:
            raise HTTPException(status_code=400, detail="Anime can't be placed in queue unless it is in plan to watch status")
    if entry.queue_position is not None:
            raise HTTPException(status_code=409, detail="Anime is already in the queue")

    max_position = db.query(func.max(LibraryEntry.queue_position)).scalar() or 0
    entry.queue_position = max_position + 1
    db.commit()
    db.refresh(entry)
    await manager.broadcast({"type": "queue_changed", "anime_id": anime_id})
    return entry

@router.delete("/queue/{anime_id}")
async def remove_from_queue(anime_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    entry = db.query(LibraryEntry).filter(LibraryEntry.anime_id == anime_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Library entry not found")
    if entry.queue_position is None:
        raise HTTPException(status_code=409, detail="Anime is not in the queue")
    entry.queue_position = None
    compact_queue(db)
    db.commit()
    await manager.broadcast({"type": "queue_changed", "anime_id": anime_id})
    return {"detail": "Anime removed from queue"}

class ReorderQueueRequest(BaseModel):
    anime_ids: list[int]


@router.patch("/queue/reorder")
async def reorder_queue(request: ReorderQueueRequest,db: Session = Depends(get_db),current_user=Depends(get_current_user),):
    anime_ids = request.anime_ids
    if len(anime_ids) != len(set(anime_ids)):
        raise HTTPException(status_code=400, detail="Duplicate anime IDs in list")
    
    queued = db.query(LibraryEntry).filter(LibraryEntry.queue_position.isnot(None)).all()
    queued_by_id = {entry.anime_id: entry for entry in queued}

    if set(anime_ids) != set(queued_by_id.keys()):
        raise HTTPException(status_code=409, detail="Queue has changed, refresh and try again")

    for position, anime_id in enumerate(anime_ids, start=1):
        queued_by_id[anime_id].queue_position = position

    db.commit()
    await manager.broadcast({"type": "queue_changed"})
    return {"detail": "Queue reordered"}


