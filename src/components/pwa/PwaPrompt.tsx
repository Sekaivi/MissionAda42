'use client';

import React, { useEffect, useState } from 'react';

import { ArrowDownOnSquareIcon, ArrowUpOnSquareIcon } from '@heroicons/react/24/outline';
import { PlusIcon } from '@heroicons/react/24/solid';

import { AlphaButton } from '@/components/alpha/AlphaButton';
import { AlphaModal } from '@/components/alpha/AlphaModal';
import { useIsClient } from '@/hooks/useIsClient';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaPrompt = () => {
    const isClient = useIsClient();

    const [isVisible, setIsVisible] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

    const isIOS = isClient
        ? /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase())
        : false;

    useEffect(() => {
        if (!isClient) return;

        const nav = window.navigator as Navigator & { standalone?: boolean };

        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;

        if (isStandalone) return;

        const hasRefused = sessionStorage.getItem('pwa_prompt_dismissed');
        if (hasRefused) return;

        if (isIOS) {
            // iOS
            const t = setTimeout(() => setIsVisible(true), 300);
            return () => clearTimeout(t);
        } else {
            // Android
            const handleBeforeInstallPrompt = (e: Event) => {
                e.preventDefault();
                setDeferredPrompt(e as BeforeInstallPromptEvent);
                setIsVisible(true);
            };

            window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

            return () => {
                window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            };
        }
    }, [isClient, isIOS]);

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            setIsVisible(false);
        }
        setDeferredPrompt(null);
    };

    const handleDismiss = () => {
        setIsVisible(false);
        sessionStorage.setItem('pwa_prompt_dismissed', 'true');
    };

    if (!isClient) return null;

    return (
        <AlphaModal
            isOpen={isVisible}
            onClose={handleDismiss}
            title={"Installer l'application"}
            Icon={ArrowDownOnSquareIcon}
        >
            <p>
                Pour une meilleure expérience (plein écran, fluidité), installez l'application
                Mission Ada42.
            </p>

            {isIOS && (
                <>
                    <p className="text-start">Via Safari :</p>{' '}
                    <ol className={'list-decimal'}>
                        <li>
                            <div className="flex items-center gap-2">
                                <span>Appuyez sur</span>
                                <ArrowUpOnSquareIcon className="text-brand-blue h-5 w-5" />
                                <span className="text-brand-blue font-bold">Partager</span>
                            </div>
                        </li>
                        <li>
                            <div className="flex items-center gap-2">
                                <span>Cherchez</span>
                                <div className="border-brand-blue text-brand-blue flex items-center gap-1 rounded border-2 p-0.5">
                                    <PlusIcon className="h-3 w-3" />
                                </div>
                                <span className={'text-brand-blue font-bold'}>
                                    Sur l'écran d'accueil
                                </span>
                            </div>
                        </li>
                    </ol>
                </>
            )}

            {/* android */}
            {!isIOS && (
                <AlphaButton
                    variant={'secondary'}
                    onClick={handleInstallClick}
                    className={'mx-auto'}
                >
                    Installer maintenant
                </AlphaButton>
            )}
        </AlphaModal>
    );
};
