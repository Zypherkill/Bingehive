'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { FaFilm, FaSearch, FaPlus, FaStar } from 'react-icons/fa';

export const NavBarMobile = () => {
	const pathname = usePathname();

	if (pathname === '/') return null;

	const isActive = (path: string) => pathname === path;

	return (
		<nav
			className='fixed bottom-0 left-0 right-0 md:hidden z-40'
			style={{
				backgroundColor: 'var(--color-bg-dark)',
				borderTop: `1px solid var(--color-bg-secondary)`,
			}}>
			<div className='flex justify-around items-center h-20'>
				<Link
					href='/library'
					className='flex flex-col items-center justify-center w-full h-full group transition-all hover:opacity-80'
					style={{
						color: isActive('/library')
							? 'var(--color-primary)'
							: 'var(--color-text-secondary)',
					}}>
					<FaFilm className='w-5 h-5 mb-1' />
					<span className='text-xs font-medium'>Library</span>
				</Link>
				<Link
					href='/search'
					className='flex flex-col items-center justify-center w-full h-full group transition-all hover:opacity-80'
					style={{
						color: isActive('/search')
							? 'var(--color-primary)'
							: 'var(--color-text-secondary)',
					}}>
					<FaSearch className='w-5 h-5 mb-1' />
					<span className='text-xs font-medium'>Discover</span>
				</Link>
				<Link
					href='/add'
					className='flex flex-col items-center justify-center w-full h-full group transition-all hover:opacity-80'
					style={{
						color: isActive('/add')
							? 'var(--color-primary)'
							: 'var(--color-text-secondary)',
					}}>
					<FaPlus className='w-5 h-5 mb-1' />
					<span className='text-xs font-medium'>Add</span>
				</Link>
				<Link
					href='/top'
					className='flex flex-col items-center justify-center w-full h-full group transition-all hover:opacity-80'
					style={{
						color: isActive('/top')
							? 'var(--color-primary)'
							: 'var(--color-text-secondary)',
					}}>
					<FaStar className='w-5 h-5 mb-1' />
					<span className='text-xs font-medium'>Favorites</span>
				</Link>
			</div>
		</nav>
	);
};
