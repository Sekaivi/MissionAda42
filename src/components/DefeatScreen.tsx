'use client';

import React, { useEffect, useState } from 'react';

import { ExclamationTriangleIcon, NoSymbolIcon, XCircleIcon } from '@heroicons/react/24/solid';
import { motion } from 'framer-motion';

import { AlphaButton } from '@/components/alpha/AlphaButton';
import { AlphaCard } from '@/components/alpha/AlphaCard';
import { DialogueBox } from '@/components/dialogueBox';
import { useEscapeGame } from '@/context/EscapeGameContext';
import { CHARACTERS } from '@/data/characters';
import { useGameScenario } from '@/hooks/useGameScenario';
import { DialogueLine } from '@/types/dialogue';
import { GameState } from '@/types/game';
import { say } from '@/utils/dialogueUtils';

type DefeatPhases = 'defeat_revealed' | 'defeat_unknown';

const INTRO_LINES = [
    say(CHARACTERS.goguey, '“ ̖ͦ ̝̯̬͂͌ ̦͐ͥͫJ̜͛e̠ͨ ̞̅c͈̺͕͆̓̂r̝̟̆ͣͅȏ̠̤̄i̯ͤs̖̈́ ̺̀q̙̮̙̂u͈̓͗̈́ĕ͔ ͉̣̗̾͐j̠͈̓̆̌e͎̘̳ͥͨ̀ ̺͔ͫp̞̖͔̈́̓e͙̼̰ͧͭr̟̼ͨ̆d̃͐ͅs͔̩̤͛ ̗̗̭ͦͩl̻̰̊e̦͍͔ͫͤ̽ ̟̼͊̒c͕̆̊ͬo̦̓̃n̯̑t̜̋ͣͥa̞̩͙ͨ̈́̿c̭͍̎t̯̫̑̆ ̮͚ͤ͗͊a͓̐͂v̯ͮe̦̯̽ͨc̙̆̈ ̮͌v͉̒͑o̤̣͌ủ̘s̞͚͆ ̳͇͖͐́ͩ ̙͖͙ͫͦ ͍̣̻̊”', {
        emotion: 'shocked',
    }),
];

const CRASH_DURATION_MS = 3000;
const CRASH_DURATION_S = CRASH_DURATION_MS / 1000;

const DEFEAT_SCRIPTS: Record<DefeatPhases, DialogueLine[]> = {
    // 4 pièces à conviction => reveal
    defeat_revealed: [
        ...INTRO_LINES,
        say(
            CHARACTERS.romanens,
            "L'analyse des preuves est formelle. Le coupable est un étudiant de Mesures Physiques..."
        ),
        say(CHARACTERS.romanens, "Il s'agit de Guy Ohm. Il avait postulé en MMI l'an dernier."),
        say(
            CHARACTERS.harry,
            "HAHA ! VOUS AVEZ MIS TROP DE TEMPS ! LA RIGUEUR SCIENTIFIQUE DE MPH L'EMPORTE SUR VOS DESSINS D'MMI !"
        ),
        say(
            CHARACTERS.harry,
            'JE SUIS GUY OHM, ET JE VAIS FAIRE DISJONCTER TOUT VOTRE DÉPARTEMENT !'
        ),
        say(
            CHARACTERS.paj,
            "Guy Ohm... J'aurais dû m'en douter. Il nous aura opposé une sacrée résistance.",
            { emotion: 'angry' }
        ),
    ],

    // 0 à 3 pièces => identité inconnue
    defeat_unknown: [
        ...INTRO_LINES,
        say(CHARACTERS.unknown, "HAHAHA ! VOUS ÊTES LENTS ! C'EST ÇA L'ÉLITE DU MULTIMÉDIA ?"),
        say(
            CHARACTERS.unknown,
            "RETOURNEZ JOUER AVEC PHOTOSHOP. LA PHYSIQUE ET LE CODE, C'EST POUR LES GRANDS."
        ),
        say(CHARACTERS.unknown, 'MON VIRUS EST DÉJÀ EN TRAIN DE CONSUMER VOS PROJETS DE SAE...'),
    ],
};

interface DefeatScreenProps {
    gameState: GameState | null | undefined;
}

export default function DefeatScreen({ gameState }: DefeatScreenProps) {
    const { isDialogueOpen, currentScript, onDialogueComplete, triggerPhase } =
        useGameScenario<DefeatPhases>(DEFEAT_SCRIPTS);

    const [isCrashing, setIsCrashing] = useState(false);

    useEffect(() => {
        if (!gameState) return;

        const inventory = gameState.inventory || [];
        const cluesFoundCount = inventory.filter((i) => i.isFound).length;

        if (cluesFoundCount >= 4) {
            triggerPhase('defeat_revealed');
        } else {
            triggerPhase('defeat_unknown');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // fin du dialogue -> crash
    const handleDialogueFinish = () => {
        onDialogueComplete();
        setIsCrashing(true);
    };

    const { logout } = useEscapeGame();

    // fermeture PWA/browser
    useEffect(() => {
        if (isCrashing) {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate([50, 50, 50, 50, 100, 50, 100, 50, 500, 50, 1000]);
            }

            const timer = setTimeout(() => {
                const nav = window.navigator as Navigator & { standalone?: boolean };

                const isPWA =
                    window.matchMedia('(display-mode: standalone)').matches ||
                    nav.standalone === true;

                // tentatives
                if (isPWA) {
                    // window.close() fonctionne parfois sur Android WebAPK
                    try {
                        window.close();
                    } catch (e) {
                        console.log('Close failed', e);
                    }

                    // retour arrière : hack Android => si pas d'historique, Android ferme l'app
                    try {
                        window.history.back();
                    } catch (e) {
                        console.log('Back failed', e);
                    }

                    // fallback : rediriger vers about:blank
                    setTimeout(() => {
                        window.location.href = 'about:blank';
                    }, 200);
                } else {
                    // navigateur mobile classique ou desktop => about:blank
                    window.location.href = 'about:blank';
                }
                logout();
            }, CRASH_DURATION_MS); // temps d'animation de crash

            return () => clearTimeout(timer);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCrashing]);

    if (isCrashing) {
        return <HardcoreCrashOverlay />;
    }

    return (
        <div className="relative">
            <DialogueBox
                isOpen={isDialogueOpen}
                script={currentScript}
                onComplete={handleDialogueFinish}
            />

            <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="z-10 w-full text-center"
            >
                <div className="relative mb-8 inline-block">
                    <motion.div
                        animate={{
                            x: [0, -5, 5, -2, 2, 0],
                            opacity: [1, 0.8, 1],
                        }}
                        transition={{
                            repeat: Infinity,
                            duration: 0.2,
                            repeatDelay: 2,
                        }}
                    >
                        <ExclamationTriangleIcon className="text-brand-error mx-auto h-32 w-32 drop-shadow-[0_0_15px_var(--color-brand-error)]" />
                    </motion.div>
                </div>

                <AlphaCard className="border-brand-error/50">
                    <div className="space-y-6 py-4">
                        <div>
                            <h1
                                className="text-brand-error mb-2 text-4xl font-black tracking-widest uppercase"
                                style={{
                                    textShadow: '2px 2px 0px rgba(255,0,0,0.5)',
                                }}
                            >
                                ÉCHEC CRITIQUE
                            </h1>
                            <p className="text-brand-error/80 font-mono text-sm uppercase">
                                Connexion au serveur perdue
                            </p>
                        </div>

                        <div className="text-brand-error flex items-center justify-center gap-2">
                            <XCircleIcon className="h-4 w-4" />
                            <span>Protocole Antivirus : OFF</span>
                        </div>
                        <div className="text-brand-error flex items-center justify-center gap-2">
                            <NoSymbolIcon className="h-4 w-4" />
                            <span>Données corrompues</span>
                        </div>

                        <AlphaButton
                            variant="danger"
                            onClick={() => window.alert('petit malin va')}
                            className={'mx-auto'}
                        >
                            Retour au Menu
                        </AlphaButton>
                    </div>
                </AlphaCard>
            </motion.div>

            {/* bg glitch */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-20">
                {[...Array(5)].map((_, i) => (
                    <motion.div
                        key={i}
                        className="bg-brand-error absolute h-[1px] w-full"
                        style={{ top: `${i * 20 + 10}%` }}
                        animate={{
                            x: ['-100%', '100%'],
                            opacity: [0, 1, 0],
                        }}
                        transition={{
                            duration: 0.5 + (i % 2) * 0.2,
                            repeat: Infinity,
                            ease: 'linear',
                            delay: i * 0.2,
                        }}
                    />
                ))}
            </div>
        </div>
    );
}

// composant crash
interface BinaryItem {
    key: number;
    opacity: number;
    bit: string;
    hex: number;
}

interface GlitchBar {
    key: number;
    height: string;
    top: string;
    duration: number;
}

const generateBinaryStream = (): BinaryItem[] => {
    return Array.from({ length: 500 }).map((_, i) => ({
        key: i,
        opacity: Math.random(),
        bit: Math.random() > 0.5 ? '0' : '1',
        hex: Math.floor(Math.random() * 999),
    }));
};

const generateGlitchBars = (): GlitchBar[] => {
    return Array.from({ length: 10 }).map((_, i) => ({
        key: i,
        height: Math.random() * 50 + 'px',
        top: Math.random() * 100 + '%',
        duration: 0.1 + Math.random() * 0.2,
    }));
};

const HardcoreCrashOverlay = () => {
    const [binaryStream] = useState<BinaryItem[]>(() => generateBinaryStream());
    const [glitchBars] = useState<GlitchBar[]>(() => generateGlitchBars());

    return (
        <div className="fixed inset-0 z-[99999] cursor-none overflow-hidden">
            {/* flashs */}
            <motion.div
                className="bg-background absolute inset-0 mix-blend-difference"
                animate={{ opacity: [0, 1, 0, 0.5, 0] }}
                transition={{ duration: 0.15, repeat: Infinity, repeatType: 'mirror' }}
            />

            {/* texte */}
            <div className="text-brand-emerald absolute inset-0 overflow-hidden p-4 font-mono text-xs break-all opacity-50">
                {binaryStream.map((item) => (
                    <span key={item.key} style={{ opacity: item.opacity }}>
                        {item.bit} FATAL ERROR 0x000{item.hex} SYSTEM HALTED{' '}
                    </span>
                ))}
            </div>

            {/* élément qui crash */}
            <div className="flex h-full w-full flex-col items-center justify-center">
                <ExclamationTriangleIcon className="text-brand-error h-64 w-64 animate-pulse" />
                <h1 className="bg-foreground text-brand-error px-4 text-center text-6xl font-black">
                    SYSTEM FAILURE
                </h1>
                <p className="text-background mt-4 font-mono">DELETING ALL DATA...</p>
            </div>

            {/* bandes de glitch horizontales */}
            {glitchBars.map((bar) => (
                <motion.div
                    key={bar.key}
                    className="bg-brand-error/50 absolute w-full"
                    style={{
                        height: bar.height,
                        top: bar.top,
                    }}
                    animate={{
                        x: ['-100%', '100%'],
                        opacity: [0, 1, 0],
                    }}
                    transition={{
                        duration: bar.duration,
                        repeat: Infinity,
                    }}
                />
            ))}

            {/* écran noir final */}
            <motion.div
                className="absolute inset-0 z-50 bg-black"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: CRASH_DURATION_S - 0.3, duration: 0.1 }}
            />
        </div>
    );
};
