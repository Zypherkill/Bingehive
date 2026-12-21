'use client';
import { useState, useEffect } from 'react';
import { LibraryEntryFull, LibraryStatus } from '@/types';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import {
	getLibrary,
	addToqueue,
	removeFromQueue,
	reorderQueue,
	swapWatching,
	updateStatus,
} from '@/lib/api';
import { FaCheck, FaChevronDown, FaFilm } from 'react-icons/fa';
import { BiAddToQueue } from 'react-icons/bi';
import { statusColor } from '@/utils/utils';
import { PageTransition } from '@/components/PageTransition';
import { AnimatePresence, motion } from 'framer-motion';
import { getTitle } from '@/utils/utils';
import { useAuthStore } from '@/store/authStore';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { QueueModal } from '@/components/QueueModal';
import { IoRemove } from 'react-icons/io5';
import { AnimeModal } from '@/components/AnimeModal';
import { useLibrarySocket } from '@/hooks/useLibrarySocket';
import toast from 'react-hot-toast';
import {
	handleConfirmDelete,
	handleDeleteClick,
	handleRandomize,
} from '@/lib/handleFunctions';
import { AnimeCard } from '@/components/AnimeCard';

const Library = () => {
	const { token } = useAuthStore();
	const [library, setLibrary] = useState<LibraryEntryFull[]>([]);
	const [filter, setFilter] = useState<LibraryStatus>('plan_to_watch');
	const [isLoading, setIsLoading] = useState(true);
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [animeToDelete, setAnimeToDelete] = useState<{
		id: number;
		title: string;
	} | null>(null);
	const [selectedEntry, setSelectedEntry] = useState<LibraryEntryFull | null>(
		null,
	);
	const [librarySearchQuery, setLibrarySearchQuery] = useState('');
	const [queueModalOpen, setQueueModalOpen] = useState(false);
	const [isUpdatingQueue, setIsUpdatingQueue] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const itemsPerPage = 24;

	const scrollToTop = () => {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	};

	const filters: LibraryStatus[] = [
		'plan_to_watch',
		'completed',
		'on_hold',
		'dropped',
	];

	useLibrarySocket((data) => {
		if (data.type === 'status_changed') {
			setLibrary((prev) =>
				prev.map((entry) =>
					entry.anime_id === data.anime_id
						? { ...entry, status: data.status }
						: entry,
				),
			);
		} else if (
			data.type === 'anime_added' ||
			data.type === 'anime_removed' ||
			data.type === 'queue_changed'
		) {
			getLibrary().then((newData) => setLibrary(newData ?? []));
		}
	});

	useEffect(() => {
		if (!token) return;
		getLibrary()
			.then((data) => {
				setLibrary(Array.isArray(data) ? data : []);
				setIsLoading(false);
			})
			.catch(() => {
				setLibrary([]);
				setIsLoading(false);
			});
	}, [token]);

	const searchQuery = librarySearchQuery.trim().toLowerCase();
	const filtered = library
		.filter((entry) => {
			if (searchQuery) {
				return true;
			} else {
				return entry.status === filter;
			}
		})
		.filter((entry) => {
			if (searchQuery) {
				return getTitle(entry.anime).toLowerCase().includes(searchQuery);
			} else {
				return true;
			}
		})
		.sort((a, b) => getTitle(a.anime).localeCompare(getTitle(b.anime)));

	// Pagination calculations
	const totalPages = Math.ceil(filtered.length / itemsPerPage);
	const startIndex = (currentPage - 1) * itemsPerPage;
	const paginatedFiltered = filtered.slice(
		startIndex,
		startIndex + itemsPerPage,
	);

	useEffect(() => {
		scrollToTop();
	}, [currentPage]);

	const currentlyWatching = library.find(
		(entry) => entry.status === 'watching',
	);
	const queue = library
		.filter((entry) => entry.queue_position !== null)
		.sort(
			(a, b) =>
				(a.queue_position ?? 0) - (b.queue_position ?? 0),
		);

	const onConfirmDelete = () =>
		handleConfirmDelete(
			animeToDelete,
			setLibrary,
			setAnimeToDelete,
			setDeleteDialogOpen,
		);

	const onDeleteClick = (animeId: number, title: string) =>
		handleDeleteClick(
			animeId,
			title,
			setAnimeToDelete,
			setDeleteDialogOpen,
		);

	const onRandomize = () => handleRandomize(library, currentlyWatching);
	const onWatchNext = async () => {
		const nextEntry = queue[0];
		if (!nextEntry) {
			toast.error('The queue is empty');
			return;
		}

		setIsUpdatingQueue(true);
		try {
			if (currentlyWatching) {
				await swapWatching(nextEntry.anime_id, 'completed');
			} else {
				await updateStatus(nextEntry.anime_id, 'watching');
			}
			await refreshLibrary();
			toast.success(`Now watching ${getTitle(nextEntry.anime)}!`);
		} catch {
			toast.error('Could not start the next queued anime');
		} finally {
			setIsUpdatingQueue(false);
		}
	};
	const onFilterChange = (nextFilter: LibraryStatus) => {
		setFilter(nextFilter);
		setCurrentPage(1);
		scrollToTop();
	};

	const refreshLibrary = async () => {
		const newData = await getLibrary();
		setLibrary(Array.isArray(newData) ? newData : []);
	};

	const onAddToQueue = async (animeId: number) => {
		setIsUpdatingQueue(true);
		try {
			await addToqueue(animeId);
			await refreshLibrary();
			toast.success('Added to queue');
		} catch {
			toast.error('Could not add anime to queue');
		} finally {
			setIsUpdatingQueue(false);
		}
	};

	const onRemoveFromQueue = async (animeId: number) => {
		setIsUpdatingQueue(true);
		try {
			await removeFromQueue(animeId);
			await refreshLibrary();
		} catch {
			toast.error('Could not remove anime from queue');
		} finally {
			setIsUpdatingQueue(false);
		}
	};

	const onReorderQueue = async (animeIds: number[]) => {
		setIsUpdatingQueue(true);
		try {
			await reorderQueue(animeIds);
			await refreshLibrary();
		} catch {
			toast.error('Could not reorder queue');
			try {
				await refreshLibrary();
			} catch {
				toast.error('Could not refresh the queue');
			}
		} finally {
			setIsUpdatingQueue(false);
		}
	};

	return (
		<ProtectedRoute>
			<PageTransition>
				<div className='flex flex-col items-center min-h-screen mt-0 md:mt-6'>
					<div
						className='relative w-full max-w-7xl rounded-lg overflow-hidden min-h-96'
						style={{
							backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.8), rgba(0,0,0,0.3)), url('/currently_watching.jpg')`,
							backgroundSize: 'cover',
							backgroundPosition: '70% 30%',
						}}>
						<div className='flex flex-col justify-end h-full p-8 min-h-96'>
							<p
								className='text-sm uppercase tracking-wider'
								style={{
									color: 'var(--color-text-secondary)',
								}}>
								Currently Watching
							</p>
							<h2
								className='text-4xl font-bold mt-2'
								onClick={() => {
									if (currentlyWatching) {
										setSelectedEntry(currentlyWatching);
									}
								}}
								style={{
									color: 'var(--color-text-white)',
									cursor: currentlyWatching
										? 'pointer'
										: 'default',
								}}>
								{currentlyWatching
									? getTitle(currentlyWatching.anime)
									: 'Nothing selected'}
							</h2>
							<p
								className='mt-2 line-clamp-2'
								style={{ color: 'var(--color-text-primary)' }}>
								{currentlyWatching?.anime.synopsis ??
									'No synopsis available.'}
							</p>
							<div className='mt-4 flex flex-wrap gap-3'>
								<button
									type='button'
									onClick={onWatchNext}
									disabled={
										queue.length === 0 || isUpdatingQueue
									}
									className='w-fit px-6 py-2 rounded transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer'
									style={{
										border: '2px solid var(--color-primary)',
										color: 'var(--color-primary)',
									}}
									onMouseEnter={(e) => {
										e.currentTarget.style.backgroundColor =
											'var(--color-primary)';
										e.currentTarget.style.color =
											'var(--color-text-black)';
									}}
									onMouseLeave={(e) => {
										e.currentTarget.style.backgroundColor =
											'transparent';
										e.currentTarget.style.color =
											'var(--color-primary)';
									}}>
									Next in Queue
								</button>
								<button
									type='button'
									onClick={onRandomize}
									className='w-fit px-6 py-2 rounded transition-colors'
									style={{
										border: '2px solid var(--color-primary)',
										color: 'var(--color-primary)',
										cursor: 'pointer',
									}}
									onMouseEnter={(e) => {
										e.currentTarget.style.backgroundColor =
											'var(--color-primary)';
										e.currentTarget.style.color =
											'var(--color-text-black)';
									}}
									onMouseLeave={(e) => {
										e.currentTarget.style.backgroundColor =
											'transparent';
										e.currentTarget.style.color =
											'var(--color-primary)';
									}}>
									Randomize Next
								</button>
							</div>
						</div>
					</div>
					<div className='w-full max-w-7xl mx-auto px-6 md:px-0 mt-4 md:mt-6'>
						<div className='grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 md:grid-cols-[auto_minmax(240px,1fr)_auto_auto]'>
							<div className='col-start-1 row-start-1 flex items-center'>
								<div className='flex min-w-0 items-center gap-3'>
									<div
										className='w-10 h-10 shrink-0 rounded-lg flex items-center justify-center'
										style={{
											backgroundColor:
												'var(--color-primary)',
										}}>
										<FaFilm
											style={{
												color: 'var(--color-text-black)',
											}}
										/>
									</div>
									<div>
										<p
											className='text-xs uppercase tracking-wider'
											style={{
												color: 'var(--color-text-secondary)',
											}}>
											Our Sanctuary
										</p>
										<h1
											className='text-2xl font-bold'
											style={{
												color: 'var(--color-text-white)',
											}}>
											Library
										</h1>
									</div>
								</div>
							</div>

							<div className='contents'>
								<div className='col-start-1 row-start-2 min-w-0 md:col-start-2 md:row-start-1 md:w-full md:justify-self-end'>
									<input
										type='text'
										value={librarySearchQuery}
										onChange={(e) => {
											setLibrarySearchQuery(
												e.target.value,
											);
											setCurrentPage(1);
										}}
										placeholder='Search in library...'
										className='w-full h-10 px-3 rounded-xl focus:outline-none focus:ring-2'
										style={
											{
												backgroundColor:
													'var(--color-bg-card)',
												color: 'var(--color-text-white)',
												'--tw-ring-color':
													'var(--color-primary)',
											} as React.CSSProperties
										}
									/>
								</div>
								<div className='relative col-start-2 row-start-1 flex justify-end md:hidden'>
									<button
										type='button'
										aria-expanded={dropdownOpen}
										onClick={() =>
											setDropdownOpen(!dropdownOpen)
										}
										className='h-10 flex items-center justify-between gap-2 px-3 rounded-lg text-sm font-medium transition-colors min-w-32'
										style={{
											backgroundColor:
												'var(--color-bg-card)',
											color: 'var(--color-text-primary)',
										}}>
										{filter
											.replace(/_/g, ' ')
											.replace(/^\w/, (c) =>
												c.toUpperCase(),
											)}
										<motion.div
											animate={{
												rotate: dropdownOpen ? 180 : 0,
											}}
											transition={{ duration: 0.2 }}>
											<FaChevronDown size={12} />
										</motion.div>
									</button>

									<AnimatePresence>
										{dropdownOpen && (
											<motion.div
												initial={{ opacity: 0, y: -10 }}
												animate={{ opacity: 1, y: 0 }}
												exit={{ opacity: 0, y: -10 }}
												transition={{ duration: 0.2 }}
												className='absolute top-full mt-0.5 right-0 rounded-lg overflow-hidden z-50 w-30'
												style={{
													backgroundColor:
														'var(--color-bg-card)',
												}}>
												{filters.map((f) => (
													<button
														key={f}
														onClick={() => {
															onFilterChange(f);
															setDropdownOpen(
																false,
															);
														}}
														className='flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-sm font-medium transition-colors w-full'
														style={{
															backgroundColor:
																filter === f
																	? 'var(--color-primary)'
																	: 'transparent',
															color:
																filter === f
																	? 'var(--color-text-black)'
																	: 'var(--color-text-secondary)',
														}}>
														{f
															.replace(/_/g, ' ')
															.replace(
																/^\w/,
																(c) =>
																	c.toUpperCase(),
															)}
													</button>
												))}
											</motion.div>
										)}
									</AnimatePresence>
								</div>
								<div className='hidden md:col-start-4 md:row-start-1 md:block'>
									<div
										className='flex rounded-lg gap-1 overflow-hidden transition-all duration-700'
										style={{
											backgroundColor:
												'var(--color-bg-card)',
										}}>
										{filters.map((f) => (
											<button
												key={f}
												onClick={() =>
													onFilterChange(f)
												}
												className='h-10 px-4 rounded-md text-sm font-medium transition-colors whitespace-nowrap'
												style={{
													backgroundColor:
														filter === f
															? 'var(--color-primary)'
															: 'transparent',
													color:
														filter === f
															? 'var(--color-text-black)'
															: 'var(--color-text-secondary)',
												}}>
												{f
													.replace(/_/g, ' ')
													.replace(/^\w/, (c) =>
														c.toUpperCase(),
													)}
											</button>
										))}
									</div>
								</div>
							</div>

							<button
								type='button'
								aria-label={`Open queue with ${queue.length} anime`}
								onClick={() => setQueueModalOpen(true)}
								className='col-start-2 row-start-2 flex h-10 w-full shrink-0 items-center justify-center gap-2 justify-self-stretch rounded-lg px-3 text-sm font-medium transition-opacity hover:opacity-80 md:col-start-3 md:row-start-1 md:w-auto md:justify-self-end'
								style={{
									backgroundColor: 'var(--color-bg-card)',
									color: 'var(--color-primary)',
								}}>
								<BiAddToQueue aria-hidden='true' />
								<span>Queue</span>
								<span
									className='rounded px-1.5 py-0.5 text-xs'
									style={{
										backgroundColor:
											'var(--color-primary)',
										color: 'var(--color-text-black)',
									}}>
									{queue.length}
								</span>
							</button>
						</div>
					</div>

					{filtered.length === 0 ? (
						<p style={{ color: 'var(--color-text-white)' }}>
							No anime found.
						</p>
					) : (
						<div className='flex flex-col items-center'>
							<div className='grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 py-6 max-w-7xl mx-auto px-6 md:px-0'>
								{paginatedFiltered.map((entry, index) => (
									<AnimeCard
										key={entry.anime_id}
										className='cursor-pointer'
										animationDelay={index * 0.1}
										title={getTitle(entry.anime)}
										imageAlt={getTitle(entry.anime)}
										imageUrl={entry.anime.image_url}
										onImageClick={() =>
											setSelectedEntry(entry)
										}
										imageClassName='h-69 rounded-t-md'
										footerClassName='rounded-b-md justify-between gap-2'
										topLeftOverlay={
											<div
												className='flex items-center absolute top-0 left-0 px-3 py-2 rounded text-sm font-bold'
												style={{
													backgroundColor:
														'var(--color-bg-card)',
													color: 'var(--color-accent-warning)',
												}}>
												⭐{' '}
												{entry.anime.mean_score ??
													'N/A'}
											</div>
										}
										topRightOverlay={
											entry.status === 'plan_to_watch' ? (
												<button
													type='button'
													aria-label={
														entry.queue_position !==
														null
															? `Queued at position ${entry.queue_position}`
															: `Add ${getTitle(entry.anime)} to queue`
													}
													disabled={
														isUpdatingQueue ||
														entry.queue_position !==
															null
													}
													className='flex items-center gap-1 absolute top-0 right-0 px-3 py-2 rounded text-sm font-bold transition-opacity disabled:cursor-default disabled:opacity-100'
													style={{
														backgroundColor:
															entry.queue_position !==
															null
																? 'var(--color-success)'
																: 'var(--color-primary-dark)',
														color: 'var(--color-text-black)',
													}}
													onClick={() =>
														onAddToQueue(
															entry.anime_id,
														)
													}>
													{entry.queue_position !==
													null ? (
														<>
															<FaCheck aria-hidden='true' />
															<span>
																{
																	entry.queue_position
																}
															</span>
														</>
													) : (
														<BiAddToQueue className='text-xl' />
													)}
												</button>
											) : null
										}
										footerContent={
											<div className='w-full text-md rounded flex justify-between items-center'>
												<p
													className={`text-sm font-bold capitalize ${statusColor[entry.status]}`}>
													{entry.status
														.replace(/_/g, ' ')
														.replace(/^\w/, (c) =>
															c.toUpperCase(),
														)}
												</p>
												<IoRemove
													className='cursor-pointer text-2xl hover:opacity-75 transition-opacity'
													onClick={() => {
														onDeleteClick(
															entry.anime_id,
															getTitle(
																entry.anime,
															),
														);
													}}
													style={{
														color: 'var(--color-danger-dark)',
													}}
												/>
											</div>
										}
									/>
								))}
							</div>

							{totalPages > 1 && (
								<div className='flex items-center justify-center gap-2 mt-8 mb-6'>
									<button
										onClick={() =>
											setCurrentPage((p) =>
												Math.max(1, p - 1),
											)
										}
										disabled={currentPage === 1}
										className='px-4 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed'
										style={{
											backgroundColor:
												currentPage === 1
													? 'var(--color-bg-card)'
													: 'var(--color-primary)',
											color:
												currentPage === 1
													? 'var(--color-text-secondary)'
													: 'var(--color-text-black)',
											cursor:
												currentPage === 1
													? 'not-allowed'
													: 'pointer',
										}}>
										Previous
									</button>

									<div
										className='px-4 py-2 rounded-lg text-sm font-medium'
										style={{
											backgroundColor:
												'var(--color-bg-card)',
											color: 'var(--color-text-primary)',
										}}>
										{currentPage} / {totalPages}
									</div>

									<button
										onClick={() =>
											setCurrentPage((p) =>
												Math.min(totalPages, p + 1),
											)
										}
										disabled={currentPage === totalPages}
										className='px-4 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed'
										style={{
											backgroundColor:
												currentPage === totalPages
													? 'var(--color-bg-card)'
													: 'var(--color-primary)',
											color:
												currentPage === totalPages
													? 'var(--color-text-secondary)'
													: 'var(--color-text-black)',
											cursor:
												currentPage === totalPages
													? 'not-allowed'
													: 'pointer',
										}}>
										Next
									</button>
								</div>
							)}
						</div>
					)}
					<ConfirmDialog
						isOpen={deleteDialogOpen}
						title='Remove Anime?'
						description={
							<>
								Are you sure you want to remove{' '}
								<span
									className='font-semibold'
									style={{
										color: 'var(--color-accent-warning)',
									}}>
									{animeToDelete?.title}
								</span>
								?
							</>
						}
						confirmLabel='Remove'
						onClose={() => setDeleteDialogOpen(false)}
						onConfirm={onConfirmDelete}
					/>

					<QueueModal
						isOpen={queueModalOpen}
						entries={queue}
						isBusy={isUpdatingQueue}
						onClose={() => setQueueModalOpen(false)}
						onRemove={onRemoveFromQueue}
						onReorder={onReorderQueue}
					/>

					{selectedEntry && (
						<AnimeModal
							mode='library'
							entry={selectedEntry}
							onClose={() => setSelectedEntry(null)}
						/>
					)}
				</div>
			</PageTransition>
		</ProtectedRoute>
	);
};

export default Library;
