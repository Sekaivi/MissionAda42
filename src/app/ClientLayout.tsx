'use client';

import React, { useEffect } from 'react';

import clsx from 'clsx';

import { LocalThemeProvider } from '@/components/LocalThemeContext';

export default function ClientLayout({
    children,
    className = '',
    variant = 'light',
}: {
    children: React.ReactNode;
    variant?: 'light' | 'dark';
    className?: string;
}) {
    useEffect(() => {
        const root = document.documentElement;

        root.classList.remove('light', 'dark', 'ada-light', 'ada-dark');
        root.classList.add(`ada-${variant}`);
        root.style.colorScheme = variant;
    }, [variant]);

    return (
        <LocalThemeProvider value={variant}>
            <div
                className={clsx(
                    '_CLIENT_LAYOUT min-h-screen w-full transition-colors duration-300',
                    'bg-background text-foreground',
                    `ada-${variant}`
                )}
                style={{ colorScheme: variant }}
            >
                <div className={clsx('mx-auto w-full max-w-3xl p-8', className)}>{children}</div>
            </div>
        </LocalThemeProvider>
    );
}
