'use client';

import { useEffect, useState } from 'react';
import { FaStar } from 'react-icons/fa';
import { PageTransition } from '@/components/PageTransition';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { getTopAnime, getMyTopAnime } from '@/lib/api';
import { TopAnimeEntry } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { motion } from 'framer-motion';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation } from 'swiper/modules';
import { getTitle } from '@/utils/utils';
import 'swiper/css';
import 'swiper/css/navigation';

const TopAnimePage = () => {
	const { token, user } = useAuthStore();
	const [topAnime, setTopAnime] = useState<TopAnimeEntry[]>([]);
	const [myTopAnime, setMyTopAnime] = useState<TopAnimeEntry[]>([]);
	const [isLoading, setIsLoading] = useState(true);

	console.log('top', topAnime, 'mine', myTopAnime);

	useEffect(() => {
		if (!token || !user?.id) return;
		Promise.allSettled([getTopAnime(), getMyTopAnime(user.id)]).then(
			([topResult, myTopResult]) => {
				setTopAnime(
					topResult.status === 'fulfilled' &&
						Array.isArray(topResult.value)
						? topResult.value
						: [],
				);
				setMyTopAnime(
					myTopResult.status === 'fulfilled' &&
						Array.isArray(myTopResult.value)
						? myTopResult.value
						: [],
				);
				setIsLoading(false);
			},
		);
	}, [token, user?.id]);

	return (
		<ProtectedRoute>
			<PageTransition>
				<div className='flex flex-col items-center min-h-screen mt-0 md:mt-6'>
					<div className='w-full max-w-7xl mx-auto px-6 md:px-0 mt-4 md:mt-6'>
						<div className='flex items-center gap-3'>
							<div
								className='w-10 h-10 rounded-lg flex items-center justify-center'
								style={{
									backgroundColor: 'var(--color-primary)',
								}}>
								<FaStar
									style={{
										color: 'var(--color-text-black)',
									}}
								/>
							</div>

							<h1
								className='text-2xl font-bold'
								style={{
									color: 'var(--color-text-white)',
								}}>
								Favorites
							</h1>
						</div>
					</div>

					{isLoading ? (
						<p
							className='mt-10'
							style={{ color: 'var(--color-text-white)' }}>
							Loading top anime...
						</p>
					) : (
						<div className='w-full max-w-7xl mx-auto'>
							<div className='px-6 md:px-0 pt-6'>
								<h2
									className='text-xl font-bold'
									style={{
										color: 'var(--color-text-white)',
									}}>
									Shared Top 10
								</h2>
								{topAnime.length === 0 ? (
									<p
										className='mt-3'
										style={{
											color: 'var(--color-text-primary)',
										}}>
										No ranked anime yet.
									</p>
								) : (
									<div className='py-6'>
										<Swiper
											className='top-carousel'
											modules={[Navigation]}
											navigation
											centeredSlides={false}
											slidesPerGroupAuto
											watchOverflow
											slidesPerView='auto'
											freeMode={false}
											autoHeight={false}
											grabCursor
											observer
											observeParents
											spaceBetween={16}
											breakpoints={{
												0: {
													spaceBetween: 10,
												},
												640: {
													spaceBetween: 12,
												},
												1024: {
													spaceBetween: 16,
												},
											}}>
											{topAnime.map((anime, index) => (
												<SwiperSlide
													className='w-auto'
													key={`${anime.anime_id}-${index}`}>
													<motion.div
														className='relative w-[120px] sm:w-[145px] md:w-[170px]'
														initial={{
															opacity: 0,
															y: 10,
														}}
														animate={{
															opacity: 1,
															y: 0,
														}}
														transition={{
															delay: index * 0.06,
														}}>
														<div
															className='flex items-center absolute top-0 left-0 px-3 py-2 rounded text-sm font-bold z-10'
															style={{
																backgroundColor:
																	'var(--color-bg-card)',
																color: 'var(--color-primary)',
															}}>
															#{index + 1}
														</div>
														<img
															src={
																anime.image_url ??
																'/placeholder.png'
															}
															alt={getTitle(anime)}
															className='w-full aspect-[2/3] object-cover rounded-t-md'
														/>
														<div
															className='p-3 rounded-b-md min-h-16 flex flex-col gap-1'
															style={{
																backgroundColor:
																	'var(--color-bg-card)',
															}}>
															<p
																className='font-semibold truncate'
																style={{
																	color: 'var(--color-text-white)',
																}}>
																{getTitle(anime)}
															</p>
															<p
																className='text-sm font-bold'
																style={{
																	color: 'var(--color-accent-warning)',
																}}>
																⭐{' '}
																{anime.rating.toFixed(
																	2,
																)}
															</p>
														</div>
													</motion.div>
												</SwiperSlide>
											))}
										</Swiper>
									</div>
								)}
							</div>

							<div className='px-6 md:px-0 pb-8'>
								<h2
									className='text-xl font-bold'
									style={{
										color: 'var(--color-text-white)',
									}}>
									My Top 10
								</h2>
								{myTopAnime.length === 0 ? (
									<p
										className='mt-3'
										style={{
											color: 'var(--color-text-primary)',
										}}>
										Add more ratings to build your personal
										top 10.
									</p>
								) : (
									<div className='py-6'>
										<Swiper
											className='top-carousel'
											modules={[Navigation]}
											navigation
											centeredSlides={false}
											slidesPerGroupAuto
											watchOverflow
											slidesPerView='auto'
											freeMode={false}
											autoHeight={false}
											grabCursor
											observer
											observeParents
											spaceBetween={16}
											breakpoints={{
												0: {
													spaceBetween: 10,
												},
												640: {
													spaceBetween: 12,
												},
												1024: {
													spaceBetween: 16,
												},
											}}>
											{myTopAnime.map((anime, index) => (
												<SwiperSlide
													className='w-auto'
													key={`${anime.anime_id}-${index}`}>
													<motion.div
														className='relative w-[120px] sm:w-[145px] md:w-[170px]'
														initial={{
															opacity: 0,
															y: 10,
														}}
														animate={{
															opacity: 1,
															y: 0,
														}}
														transition={{
															delay: index * 0.06,
														}}>
														<div
															className='flex items-center absolute top-0 left-0 px-3 py-2 rounded text-sm font-bold z-10'
															style={{
																backgroundColor:
																	'var(--color-bg-card)',
																color: 'var(--color-primary)',
															}}>
															#{index + 1}
														</div>
														<img
															src={
																anime.image_url ??
																'/placeholder.png'
															}
															alt={getTitle(anime)}
															className='w-full aspect-[2/3] object-cover rounded-t-md'
														/>
														<div
															className='p-3 rounded-b-md min-h-16 flex flex-col gap-1'
															style={{
																backgroundColor:
																	'var(--color-bg-card)',
															}}>
															<p
																className='font-semibold truncate'
																style={{
																	color: 'var(--color-text-white)',
																}}>
																{getTitle(anime)}
															</p>
															<p
																className='text-sm font-bold'
																style={{
																	color: 'var(--color-accent-warning)',
																}}>
																⭐{' '}
																{anime.rating.toFixed(
																	2,
																)}
															</p>
														</div>
													</motion.div>
												</SwiperSlide>
											))}
										</Swiper>
									</div>
								)}
							</div>
						</div>
					)}
				</div>
				<style jsx global>{`
					.top-carousel {
						padding-bottom: 0;
					}
					.top-carousel .swiper-slide {
						width: auto !important;
					}

					.top-carousel .swiper-button-prev,
					.top-carousel .swiper-button-next {
						display: flex;
						align-items: center;
						justify-content: center;
						width: 35px;
						padding: 10px;
						height: 35px;
						border-radius: 9999px;
						background: var(--color-bg-card);
						color: var(--color-text-white);
						box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45);
					}

					.top-carousel .swiper-button-prev::after {
						transform: rotate(-135deg);
					}

					.top-carousel .swiper-button-next::after {
						transform: rotate(45deg);
					}

					.top-carousel .swiper-button-disabled {
						opacity: 0.35;
					}
				`}</style>
			</PageTransition>
		</ProtectedRoute>
	);
};

export default TopAnimePage;
