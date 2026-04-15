'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
    ClockIcon,
    DevicePhoneMobileIcon,
    ExclamationTriangleIcon,
    ShieldCheckIcon,
} from '@heroicons/react/24/solid';
import { clsx } from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';

import { AlphaButton } from '@/components/alpha/AlphaButton';
import { AlphaCard } from '@/components/alpha/AlphaCard';
import FeedbackPill from '@/components/alpha/AlphaFeedbackPill';
import { AlphaPuzzleHeader } from '@/components/alpha/AlphaGameHeader';
import { AlphaModal } from '@/components/alpha/AlphaModal';
import { DialogueBox } from '@/components/dialogueBox';
import { PuzzlePhases, PuzzleProps } from '@/components/puzzles/PuzzleRegistry';
import { SCENARIO } from '@/data/alphaScenario';
import { useGameScenario, useScenarioTransition } from '@/hooks/useGameScenario';
import { useOrientation } from '@/hooks/useOrientation';

type MazePuzzlePhases = PuzzlePhases | 'gameover';

interface WallConfig {
    x: number;
    y: number;
    w: number;
    h: number;
    maxH: number;
    speed: number;
    direction: 'up' | 'down';
    initialY: number;
}

const GAME_DIMENSIONS = { width: 350, height: 500 };
const BORDER_WIDTH = 4;

const LEVEL_CONFIG = {
    time: 60,
    start: { x: 20, y: 10 },
    target: { x: 305, y: 450, w: 45, h: 50 },
    walls: [
        { x: 70, y: 0, w: 25, h: 0, maxH: 460, speed: 5, direction: 'down' as const, initialY: 0 },
        { x: 210, y: 0, w: 25, h: 0, maxH: 400, speed: 5, direction: 'down' as const, initialY: 0 },
        { x: 345, y: 0, w: 5, h: 0, maxH: 500, speed: 5, direction: 'down' as const, initialY: 0 },
        { x: 210, y: 0, w: 140, h: 0, maxH: 30, speed: 1, direction: 'down' as const, initialY: 0 },
        { x: 210, y: 500, w: 25, h: 0, maxH: 60, speed: 1, direction: 'up' as const, initialY: 0 },
        {
            x: 140,
            y: 500,
            w: 25,
            h: 0,
            maxH: 400,
            speed: 5,
            direction: 'up' as const,
            initialY: 500,
        },
        {
            x: 280,
            y: 500,
            w: 25,
            h: 0,
            maxH: 400,
            speed: 5,
            direction: 'up' as const,
            initialY: 500,
        },
    ],
};

interface GameState {
    player: { x: number; y: number; w: number; h: number };
    walls: WallConfig[];
    lastTime: number;
    isLocked: boolean;
    hitFlash: number;
}

export default function MazePuzzle({ onSolve, isSolved, scripts = {}, modalConfig }: PuzzleProps) {
    const {
        gameState: phase,
        triggerPhase,
        isDialogueOpen,
        currentScript,
        onDialogueComplete,
    } = useGameScenario<MazePuzzlePhases>(scripts);

    const { data: orientation, requestPermission, permissionGranted } = useOrientation();
    const orientationRef = useRef(orientation);

    useEffect(() => {
        orientationRef.current = orientation;
    }, [orientation]);

    const calibrationOffset = useRef({ beta: 0, gamma: 0 });

    const [timeLeft, setTimeLeft] = useState(LEVEL_CONFIG.time);
    const [isStabilizing, setIsStabilizing] = useState(false);
    const isStabilizingRef = useRef(false);

    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);

    const [gameState, setGameState] = useState<GameState>({
        player: { x: LEVEL_CONFIG.start.x, y: LEVEL_CONFIG.start.y, w: 20, h: 20 },
        walls: JSON.parse(JSON.stringify(LEVEL_CONFIG.walls)),
        lastTime: 0,
        isLocked: true,
        hitFlash: 0,
    });

    const gameStateRef = useRef(gameState);
    const phaseRef = useRef(phase);

    useEffect(() => {
        phaseRef.current = phase;
    }, [phase]);

    useEffect(() => {
        gameStateRef.current = gameState;
    }, [gameState]);

    useEffect(() => {
        if (!containerRef.current) return;

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width } = entry.contentRect;
                if (width) {
                    setScale(width / GAME_DIMENSIONS.width);
                }
            }
        });

        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const initLevel = useCallback(() => {
        const newWalls: WallConfig[] = LEVEL_CONFIG.walls.map(
            (w): WallConfig => ({
                ...w,
                h: 0,
                y: w.direction === 'down' ? 0 : GAME_DIMENSIONS.height,
            })
        );

        setGameState({
            player: {
                x: LEVEL_CONFIG.start.x,
                y: LEVEL_CONFIG.start.y,
                w: 20,
                h: 20,
            },
            walls: newWalls,
            lastTime: 0,
            isLocked: true,
            hitFlash: 0,
        });

        setTimeLeft(LEVEL_CONFIG.time);
        setIsStabilizing(true);
        isStabilizingRef.current = true;
    }, []);

    const handleStart = async () => {
        await requestPermission();
        initLevel();
        triggerPhase('intro');
    };

    const resetPlayerPosition = () => {
        setGameState((prev) => ({
            ...prev,
            player: { ...prev.player, x: LEVEL_CONFIG.start.x, y: LEVEL_CONFIG.start.y },
            hitFlash: 10,
            isLocked: true,
        }));
    };

    useScenarioTransition(phase, isDialogueOpen, {
        idle: () => {
            if (!isSolved) triggerPhase('idle');
        },
        intro: () => {
            triggerPhase('playing');
        },
        gameover: () => {
            initLevel();
            triggerPhase('playing');
        },
        win: () => {
            setTimeout(() => onSolve(), SCENARIO.defaultTimeBeforeNextStep);
        },
    });

    const handleCalibrate = () => {
        if (orientation) {
            calibrationOffset.current = {
                beta: orientation.beta || 0,
                gamma: orientation.gamma || 0,
            };
            if (navigator.vibrate) navigator.vibrate(50);
        }
    };

    const update = useCallback(
        (timestamp: number) => {
            const state = gameStateRef.current;
            const currentPhase = phaseRef.current;

            if (currentPhase !== 'playing') return;

            let hasChanges = false;

            if (state.hitFlash > 0) {
                state.hitFlash--;
                hasChanges = true;
            }

            // animation murs
            let wallsMoving = false;
            const newWalls = state.walls.map((w) => {
                if (w.h < w.maxH) {
                    wallsMoving = true;
                    const nw = { ...w, h: w.h + w.speed };
                    if (w.direction === 'up') nw.y -= w.speed;
                    return nw;
                }
                return w;
            });
            if (wallsMoving) {
                hasChanges = true;
                state.walls = newWalls;
            }

            if (wallsMoving !== isStabilizingRef.current) {
                isStabilizingRef.current = wallsMoving;
                setIsStabilizing(wallsMoving);
            }

            if (wallsMoving) {
                state.isLocked = true;
                state.lastTime = timestamp;
                if (hasChanges) setGameState({ ...state });
                return;
            } else {
                state.isLocked = false;
            }

            // timer
            if (timestamp - state.lastTime >= 1000) {
                setTimeLeft((prev) => {
                    if (prev <= 1) {
                        setTimeout(() => triggerPhase('gameover'), 0);
                        return 0;
                    }
                    return prev - 1;
                });
                state.lastTime = timestamp;
            } else if (state.lastTime === 0) {
                state.lastTime = timestamp;
            }

            // mouvement joueur
            const currentOrientation = orientationRef.current;
            const beta = (currentOrientation?.beta || 0) - calibrationOffset.current.beta;
            const gamma = (currentOrientation?.gamma || 0) - calibrationOffset.current.gamma;

            let newX = state.player.x + gamma / 5;
            let newY = state.player.y + beta / 5;

            for (const w of state.walls) {
                if (
                    newX < w.x + w.w &&
                    newX + state.player.w > w.x &&
                    newY < w.y + w.h &&
                    newY + state.player.h > w.y
                ) {
                    if (navigator.vibrate) navigator.vibrate(200);
                    resetPlayerPosition();
                    return;
                }
            }

            // limite à l'intérieur du jeu
            newX = Math.max(
                BORDER_WIDTH,
                Math.min(GAME_DIMENSIONS.width - state.player.w - BORDER_WIDTH, newX)
            );
            newY = Math.max(
                BORDER_WIDTH,
                Math.min(GAME_DIMENSIONS.height - state.player.h - BORDER_WIDTH, newY)
            );

            state.player.x = newX;
            state.player.y = newY;
            hasChanges = true;

            // victoire
            const t = LEVEL_CONFIG.target;
            if (
                state.player.x < t.x + t.w &&
                state.player.x + state.player.w > t.x &&
                state.player.y < t.y + t.h &&
                state.player.y + state.player.h > t.y
            ) {
                if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
                setTimeout(() => triggerPhase('win'), 0);
            }

            if (hasChanges) setGameState({ ...state });
        },
        [triggerPhase]
    );

    useEffect(() => {
        let animationFrameId: number;
        const loop = (time: number) => {
            update(time);
            animationFrameId = requestAnimationFrame(loop);
        };
        animationFrameId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(animationFrameId);
    }, [update]);

    if (isSolved)
        return (
            <AlphaModal
                isOpen={true}
                variant="success"
                title={modalConfig?.title || 'Terminé'}
                message={modalConfig?.message || 'Module désactivé.'}
            />
        );

    return (
        <div className="mx-auto w-full max-w-md">
            <DialogueBox
                isOpen={isDialogueOpen}
                script={currentScript}
                onComplete={onDialogueComplete}
            />

            <AlphaModal
                isOpen={phase === 'win' && !isDialogueOpen}
                variant="success"
                title={modalConfig?.title || 'Puzzle validé'}
                message={modalConfig?.message || ''}
                autoCloseDuration={SCENARIO.defaultTimeBeforeNextStep}
                durationUnit={'ms'}
            />

            <AlphaPuzzleHeader
                className="mb-4"
                left={
                    <div className="flex items-center gap-2">
                        {phase === 'win' ? (
                            <ShieldCheckIcon className="text-brand-emerald h-5 w-5" />
                        ) : (
                            <ExclamationTriangleIcon className="text-brand-error h-5 w-5 animate-pulse" />
                        )}
                        <span
                            className={clsx(
                                'text-sm font-bold tracking-wider',
                                phase === 'win' ? 'text-brand-emerald' : 'text-brand-error'
                            )}
                        >
                            {phase === 'playing' ? 'ACTIVE' : 'STANDBY'}
                        </span>
                    </div>
                }
                right={
                    <div className="text-foreground/80 flex items-center gap-2">
                        <ClockIcon className="h-4 w-4" />
                        <span
                            className={clsx(
                                'font-mono text-lg font-bold',
                                timeLeft < 15 && 'text-brand-error animate-pulse'
                            )}
                        >
                            {timeLeft}s
                        </span>
                    </div>
                }
            />

            <AlphaCard className="border-brand-emerald/30 relative mx-auto block aspect-[350/500] h-[55vh] w-auto overflow-hidden bg-black/50 p-0 md:h-[75vh]">
                <AnimatePresence>
                    {(phase === 'win' || phase === 'gameover' || phase === 'idle') &&
                        !isDialogueOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 z-20 mb-0 flex flex-col items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
                            >
                                {phase === 'idle' && (
                                    <div className="text-center">
                                        <h2 className="mb-2 text-2xl font-bold text-white">
                                            GYRO-LABYRINTHE
                                        </h2>
                                        <p className="text-muted mb-6 text-sm">
                                            Guidez le fusible blanc vers la zone "EXIT".
                                            <br />
                                            <span className="text-muted text-xs">
                                                (Inclinez l'appareil pour jouer)
                                            </span>
                                        </p>
                                        {!permissionGranted ? (
                                            <AlphaButton
                                                onClick={handleStart}
                                                variant="primary"
                                                className="animate-pulse"
                                            >
                                                <DevicePhoneMobileIcon className="mr-2 h-5 w-5" />
                                                ACTIVER & JOUER
                                            </AlphaButton>
                                        ) : (
                                            <AlphaButton
                                                onClick={() => triggerPhase('intro')}
                                                className="mx-auto"
                                            >
                                                LANCER SÉQUENCE
                                            </AlphaButton>
                                        )}
                                    </div>
                                )}

                                {phase === 'win' && (
                                    <div className="text-center">
                                        <h2 className="text-brand-emerald mb-4 text-2xl font-black">
                                            SUCCÈS
                                        </h2>
                                    </div>
                                )}

                                {phase === 'gameover' && (
                                    <div className="text-center">
                                        <h2 className="text-brand-error mb-4 text-2xl font-black">
                                            TEMPS ÉCOULÉ
                                        </h2>
                                    </div>
                                )}
                            </motion.div>
                        )}
                </AnimatePresence>

                {/* Game Area Container used for responsiveness */}
                <div ref={containerRef} className="absolute inset-0 h-full w-full overflow-hidden">
                    <div
                        className="absolute top-0 left-0 origin-top-left"
                        style={{
                            width: `${GAME_DIMENSIONS.width}px`,
                            height: `${GAME_DIMENSIONS.height}px`,
                            transform: `scale(${scale || 1})`,
                        }}
                    >
                        {/* Flash */}
                        {gameState.hitFlash > 0 && (
                            <div
                                className="bg-brand-error pointer-events-none absolute inset-0"
                                style={{ opacity: gameState.hitFlash / 10 }}
                            />
                        )}

                        {/* Border */}
                        <div className="border-brand-emerald absolute inset-0 border-4" />

                        {/* Target */}
                        <div
                            className="bg-foreground absolute flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.8)]"
                            style={{
                                left: `${LEVEL_CONFIG.target.x}px`,
                                top: `${LEVEL_CONFIG.target.y}px`,
                                width: `${LEVEL_CONFIG.target.w}px`,
                                height: `${LEVEL_CONFIG.target.h}px`,
                            }}
                        >
                            <span className="text-background text-xs font-bold">EXIT</span>
                        </div>

                        {/* Walls */}
                        {gameState.walls.map((wall, idx) => (
                            <div
                                key={idx}
                                className="from-brand-error to-brand-error/80 absolute bg-gradient-to-b shadow-[0_0_8px_rgba(239,68,68,0.6)]"
                                style={{
                                    left: `${wall.x}px`,
                                    top: `${wall.y}px`,
                                    width: `${wall.w}px`,
                                    height: `${wall.h}px`,
                                }}
                            />
                        ))}

                        {/* Player */}
                        <div
                            className={clsx(
                                'absolute',
                                gameState.isLocked
                                    ? 'bg-muted'
                                    : 'bg-foreground shadow-[0_0_20px_rgba(255,255,255,0.8)]'
                            )}
                            style={{
                                left: `${gameState.player.x}px`,
                                top: `${gameState.player.y}px`,
                                width: `${gameState.player.w}px`,
                                height: `${gameState.player.h}px`,
                                opacity: phase === 'intro' ? 0.5 : 1,
                            }}
                        />
                    </div>
                </div>
            </AlphaCard>

            <div className="mt-4 space-y-3">
                {permissionGranted && phase === 'playing' && (
                    <>
                        <div className="flex gap-2">
                            <AlphaButton
                                fullWidth
                                variant="secondary"
                                onClick={handleCalibrate}
                                className="opacity-60 transition-opacity hover:opacity-100"
                            >
                                <DevicePhoneMobileIcon className="mr-2 h-5 w-5" />
                                Recalibrer position
                            </AlphaButton>
                        </div>
                        <div className="flex justify-center">
                            <FeedbackPill
                                message={
                                    isStabilizing
                                        ? 'INITIALISATION SYSTÈME...'
                                        : 'INCLINEZ POUR GUIDER'
                                }
                                type={isStabilizing ? 'error' : 'info'}
                                pulse
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
