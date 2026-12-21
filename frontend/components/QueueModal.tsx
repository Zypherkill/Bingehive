'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
	FaArrowDown,
	FaArrowUp,
	FaListUl,
	FaTimes,
	FaTrash,
} from 'react-icons/fa';
import { LibraryEntryFull } from '@/types';
import { getTitle } from '@/utils/utils';

interface QueueModalProps {
	isOpen: boolean;
	entries: LibraryEntryFull[];
	isBusy: boolean;
	onClose: () => void;
	onRemove: (animeId: number) => void;
	onReorder: (animeIds: number[]) => void;
}

export const QueueModal = ({
	isOpen,
	entries,
	isBusy,
	onClose,
	onRemove,
	onReorder,
}: QueueModalProps) => {
	useEffect(() => {
		if (!isOpen) return;

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	}, [isOpen]);

	const moveEntry = (index: number, offset: number) => {
		const targetIndex = index + offset;
		if (targetIndex < 0 || targetIndex >= entries.length) return;

		const animeIds = entries.map((entry) => entry.anime_id);
		[animeIds[index], animeIds[targetIndex]] = [
			animeIds[targetIndex],
			animeIds[index],
		];
		onReorder(animeIds);
	};

	return (
		<AnimatePresence>
			{isOpen && (
				<>
					<motion.div
						className='fixed inset-0 z-40'
						style={{ backgroundColor: 'var(--color-bg-overlay)' }}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						onClick={onClose}
					/>
					<div className='pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-3'>
						<motion.section
							role='dialog'
							aria-modal='true'
							aria-labelledby='queue-title'
							className='pointer-events-auto flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border'
							style={{
								backgroundColor: 'var(--color-bg-card)',
								borderColor: 'var(--color-bg-secondary)',
							}}
							initial={{ opacity: 0, scale: 0.95, y: 12 }}
							animate={{ opacity: 1, scale: 1, y: 0 }}
							exit={{ opacity: 0, scale: 0.95, y: 12 }}
							transition={{ duration: 0.2 }}>
						<header
							className='flex items-center justify-between border-b px-5 py-4'
							style={{
								borderColor: 'var(--color-bg-secondary)',
							}}>
							<div className='flex items-center gap-3'>
								<FaListUl
									aria-hidden='true'
									style={{ color: 'var(--color-primary)' }}
								/>
								<div>
									<h2
										id='queue-title'
										className='text-xl font-bold'
										style={{
											color: 'var(--color-text-white)',
										}}>
										Watch queue
									</h2>
									<p
										className='text-sm'
										style={{
											color: 'var(--color-text-secondary)',
										}}>
										{entries.length} anime queued
									</p>
								</div>
							</div>
							<button
								type='button'
								aria-label='Close queue'
								disabled={isBusy}
								onClick={onClose}
								className='rounded-lg p-2 transition-opacity hover:opacity-75 disabled:opacity-50'
								style={{
									color: 'var(--color-text-secondary)',
								}}>
								<FaTimes />
							</button>
						</header>

						<div className='overflow-y-auto p-4 md:p-5'>
							{entries.length === 0 ? (
								<div
									className='flex min-h-40 flex-col items-center justify-center gap-2 text-center'
									style={{
										color: 'var(--color-text-secondary)',
									}}>
									<FaListUl className='text-3xl' />
									<p>Your queue is empty.</p>
									<p className='text-sm'>
										Add anime from Plan to Watch to see them
										here.
									</p>
								</div>
							) : (
								<ol className='flex flex-col gap-3'>
									{entries.map((entry, index) => (
										<li
											key={entry.anime_id}
											className='flex items-center gap-3 rounded-xl p-3'
											style={{
												backgroundColor:
													'var(--color-bg-secondary)',
												opacity: isBusy ? 0.7 : 1,
											}}>
											<span
												className='w-6 shrink-0 text-center text-sm font-bold'
												style={{
													color: 'var(--color-primary)',
												}}>
												{index + 1}
											</span>
											{entry.anime.image_url && (
												<img
													src={entry.anime.image_url}
													alt=''
													className='h-20 w-14 shrink-0 rounded-lg object-cover'
												/>
											)}
											<div className='min-w-0 flex-1'>
												<p
													className='line-clamp-2 font-semibold'
													style={{
														color: 'var(--color-text-white)',
													}}>
													{getTitle(entry.anime)}
												</p>
												<p
													className='mt-1 text-xs capitalize'
													style={{
														color: 'var(--color-text-secondary)',
													}}>
													{entry.status.replace(
														/_/g,
														' ',
													)}
												</p>
											</div>
											<div className='flex shrink-0 items-center gap-1'>
												<div className='flex flex-col'>
													<button
														type='button'
														aria-label={`Move ${getTitle(entry.anime)} up`}
														disabled={
															isBusy || index === 0
														}
														onClick={() =>
															moveEntry(index, -1)
														}
														className='rounded p-2 transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-25'
														style={{
															color: 'var(--color-text-primary)',
														}}>
														<FaArrowUp size={13} />
													</button>
													<button
														type='button'
														aria-label={`Move ${getTitle(entry.anime)} down`}
														disabled={
															isBusy ||
															index ===
																entries.length - 1
														}
														onClick={() =>
															moveEntry(index, 1)
														}
														className='rounded p-2 transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-25'
														style={{
															color: 'var(--color-text-primary)',
														}}>
														<FaArrowDown
															size={13}
														/>
													</button>
												</div>
												<button
													type='button'
													aria-label={`Remove ${getTitle(entry.anime)} from queue`}
													disabled={isBusy}
													onClick={() =>
														onRemove(entry.anime_id)
													}
													className='rounded-lg p-2 transition-opacity hover:opacity-75 disabled:opacity-50'
													style={{
														color: 'var(--color-danger)',
													}}>
													<FaTrash />
												</button>
											</div>
										</li>
									))}
								</ol>
							)}
							</div>
						</motion.section>
					</div>
				</>
			)}
		</AnimatePresence>
	);
};
