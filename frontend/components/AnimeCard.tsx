import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface AnimeCardProps {
	title: string;
	imageAlt: string;
	imageUrl?: string | null;
	onImageClick?: () => void;
	topLeftOverlay?: ReactNode;
	topRightOverlay?: ReactNode;
	footerContent?: ReactNode;
	className?: string;
	imageClassName?: string;
	footerClassName?: string;
	animationDelay?: number;
}

export const AnimeCard = ({
	title,
	imageAlt,
	imageUrl,
	onImageClick,
	topLeftOverlay,
	topRightOverlay,
	footerContent,
	className = '',
	imageClassName = '',
	footerClassName = '',
	animationDelay = 0,
}: AnimeCardProps) => {
	return (
		<motion.div
			className={`relative ${className}`.trim()}
			initial={{ opacity: 0, y: 10 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ delay: animationDelay }}>
			{topLeftOverlay}
			{topRightOverlay}
			<img
				src={imageUrl ?? '/placeholder.png'}
				alt={imageAlt}
				className={`w-full object-cover ${imageClassName}`.trim()}
				onClick={onImageClick}
			/>
			<div
				className={`p-3 min-h-16 flex flex-col gap-1 ${footerClassName}`.trim()}
				style={{ backgroundColor: 'var(--color-bg-card)' }}>
				<p
					className='font-semibold truncate'
					style={{ color: 'var(--color-text-white)' }}>
					{title || 'Missing title'}
				</p>
				{footerContent}
			</div>
		</motion.div>
	);
};
