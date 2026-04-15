import React from 'react';

import type { Metadata } from 'next';

import { Providers } from '@/app/providers';
import { ServiceWorkerRegister } from '@/app/sw-register';
import { PwaPrompt } from '@/components/pwa/PwaPrompt';

import './globals.css';

export const metadata: Metadata = {
    title: 'Mission Ada42',
    description: "Sauvez l'IUT du virus qui le menace !",
    manifest: '/manifest.json',
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="fr" suppressHydrationWarning>
            <body>
                <ServiceWorkerRegister />
                <PwaPrompt />
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
