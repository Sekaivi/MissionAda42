'use client';

import React, { useEffect, useMemo } from 'react';

import { ClockIcon, CommandLineIcon, ShieldCheckIcon, StarIcon } from '@heroicons/react/24/solid';
import { motion } from 'framer-motion';

import { AlphaCard } from '@/components/alpha/AlphaCard';
import { AlphaInfoRow } from '@/components/alpha/AlphaInfoRow';
import { AlphaTerminalWrapper } from '@/components/alpha/AlphaTerminalWrapper';
import { DialogueBox } from '@/components/dialogueBox';
import { PuzzleProps, formatDuration } from '@/components/puzzles/PuzzleRegistry';
import { CHARACTERS } from '@/data/characters';
import { useGameScenario } from '@/hooks/useGameScenario';
import { DialogueLine } from '@/types/dialogue';
import { HistoryEntry, InventoryItem } from '@/types/game';
import { say } from '@/utils/dialogueUtils';

type VictoryPhases = 'victory_perfect' | 'victory_partial' | 'victory_bad';

const INTRO_LINE = say(CHARACTERS.unknown, 'Vous ne me retrouverez JAMAIS ! HAHAHAAA !');

const VICTORY_SCRIPTS: Record<VictoryPhases, DialogueLine[]> = {
    victory_perfect: [
        INTRO_LINE,
        say(
            CHARACTERS.romanens,
            'Grâce aux pièces à conviction que vous avez trouvées, on a pu identifier le coupable.'
        ),
        say(
            CHARACTERS.romanens,
            'C’est Harry Dler, un élève en troisième année de MPH qui avait été refusé en MMI… On va s’occuper de lui.'
        ),
        say(
            CHARACTERS.paj,
            'Et pour ça croyez-moi j’ai plein d’idées ; de la séance de torture sur Linux à des choses bien pires...',
            { emotion: 'angry' }
        ),
        say(
            CHARACTERS.goguey,
            'On va passer par les voies administratives officielles pour lui… Pierre-Alain je le dis pour toi.',
            { emotion: 'shocked' }
        ),
        say(CHARACTERS.paj, 'Et c’est bien dommage...'),
    ],
    victory_partial: [
        INTRO_LINE,
        say(
            CHARACTERS.romanens,
            "Dommage, on n'était pas loin de le retrouver mais au moins les machines de l’IUT sont saines et sauves !"
        ),
        say(CHARACTERS.romanens, 'En espérant qu’il ne refasse jamais parler de lui.'),
    ],
    victory_bad: [
        INTRO_LINE,
        say(
            CHARACTERS.romanens,
            'Bravo à vous, l’IUT peut continuer à tourner correctement grâce à vous.'
        ),
        say(
            CHARACTERS.romanens,
            'D’ailleurs n’oubliez pas les rendus des SAE qui arrivent rapidement !',
            { emotion: 'happy' }
        ),
        say(
            CHARACTERS.paj,
            '...Aucune idée de qui ça peut être mais j’espère pour lui qu’il sait se faire discret.'
        ),
    ],
};

export const VictoryScreen: React.FC<PuzzleProps> = ({ data }) => {
    const history: HistoryEntry[] = useMemo(() => data?.history || [], [data?.history]);
    const inventory: InventoryItem[] = useMemo(() => data?.inventory || [], [data?.inventory]);

    const { isDialogueOpen, currentScript, onDialogueComplete, triggerPhase } =
        useGameScenario<VictoryPhases>(VICTORY_SCRIPTS);

    const mvpData = useMemo(() => {
        let start = Number(data?.startTime || 0);
        if (start > 0 && start < 100000000000) start *= 1000;

        let end = Number(data?.lastUpdate || 0);
        if (end === 0 && history.length > 0) {
            end = history[0].solvedAt || 0;
        }
        if (end > 0 && end < 100000000000) end *= 1000;

        const totalDuration = end > start && start > 0 ? end - start : 0;

        const solverCounts: Record<string, number> = {};
        history.forEach((h) => {
            if (!h.solverName.includes('Skip') && !h.solverName.includes('ADMIN')) {
                solverCounts[h.solverName] = (solverCounts[h.solverName] || 0) + 1;
            }
        });

        let mvpName: string | null = null;
        let maxSolves = 0;
        let isTie = false;

        Object.entries(solverCounts).forEach(([name, count]) => {
            if (count > maxSolves) {
                maxSolves = count;
                mvpName = name;
                isTie = false;
            } else if (count === maxSolves && maxSolves > 0) {
                isTie = true;
            }
        });
        if (isTie) mvpName = null;

        return { mvpName, totalDuration };
    }, [data?.startTime, data?.lastUpdate, history]);

    useEffect(() => {
        const cluesFoundCount = inventory.filter((i) => i.isFound).length;
        console.log('[Victory] Indices trouvés:', cluesFoundCount);

        let selectedPhase: VictoryPhases = 'victory_bad';
        if (cluesFoundCount === 4) {
            selectedPhase = 'victory_perfect';
        } else if (cluesFoundCount >= 1) {
            selectedPhase = 'victory_partial';
        }
        triggerPhase(selectedPhase);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <>
            <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8, ease: 'backOut' }}
                className="mb-8 text-center"
            >
                <div className="relative mx-auto mb-6 flex h-32 w-32 items-center justify-center">
                    <motion.div
                        className="border-brand-emerald/30 absolute inset-0 rounded-full border-2"
                        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0, 0.5] }}
                        transition={{ duration: 3, repeat: Infinity }}
                    />
                    <motion.div
                        className="border-brand-emerald/50 absolute inset-4 rounded-full border"
                        animate={{ scale: [1, 1.1, 1], opacity: [0.8, 0.2, 0.8] }}
                        transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                    />

                    <div className="bg-brand-emerald/10 relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-[0_0_30px_rgba(16,185,129,0.4)] backdrop-blur-sm">
                        <ShieldCheckIcon className="text-brand-emerald h-14 w-14 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
                    </div>
                </div>

                <motion.h1
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="text-brand-emerald text-3xl font-black uppercase"
                    style={{ textShadow: '0 0 20px rgba(16, 185, 129, 0.5)' }}
                >
                    Système Restauré
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-brand-emerald/80 mt-2 font-mono text-sm font-bold uppercase"
                >
                    Menace éliminée • Réseau Sécurisé
                </motion.p>
            </motion.div>

            <DialogueBox
                isOpen={isDialogueOpen}
                script={currentScript}
                onComplete={onDialogueComplete}
            />

            <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.6 }}
            >
                <AlphaCard
                    className="border-brand-emerald/30 overflow-hidden backdrop-blur-xl"
                    icon={CommandLineIcon}
                    title={'Rapport de mission'}
                >
                    <AlphaInfoRow
                        label={"Temps d'exécution"}
                        value={
                            <div className="text-muted flex items-center gap-2">
                                <ClockIcon className="h-5 w-5" />
                                <span className="font-mono text-2xl font-bold">
                                    {formatDuration(mvpData.totalDuration)}
                                </span>
                            </div>
                        }
                    />

                    {mvpData.mvpName && (
                        <AlphaInfoRow
                            label={'Meilleur agent (MVP)'}
                            value={
                                <div className="bg-brand-yellow/10 text-brand-yellow border-brand-yellow/20 mt-1 flex items-center gap-1.5 rounded border px-2 py-1">
                                    <StarIcon className="h-5 w-5" />
                                    <span className="font-bold">{mvpData.mvpName}</span>
                                </div>
                            }
                        />
                    )}

                    {/* Logs Historique */}
                    <p className="text-muted text-sm font-bold uppercase">Séquence de décryptage</p>
                    <AlphaTerminalWrapper>
                        {history.map((entry, idx) => (
                            <div key={idx} className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="text-brand-emerald">[{entry.step}]</span>
                                    <span className="font-semibold text-gray-300">
                                        {entry.solverName}
                                    </span>
                                </div>
                                <span className="text-muted">
                                    {formatDuration(entry.duration * 1000)}
                                </span>
                            </div>
                        ))}
                    </AlphaTerminalWrapper>
                </AlphaCard>
            </motion.div>
        </>
    );
};
