'use client';

import React from 'react';

import { ThemeProvider } from 'next-themes';

import { EscapeGameProvider } from '@/context/EscapeGameContext';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider attribute="class">
            <EscapeGameProvider>{children}</EscapeGameProvider>
        </ThemeProvider>
    );
}
