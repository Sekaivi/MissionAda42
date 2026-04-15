'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
    ArrowLeftIcon,
    BoltIcon,
    ChartBarIcon,
    ClockIcon,
    ExclamationCircleIcon,
    FireIcon,
    PuzzlePieceIcon,
    StarIcon,
    TrophyIcon,
    WrenchIcon,
} from '@heroicons/react/24/solid';
import clsx from 'clsx';

import { AlphaButton } from '@/components/alpha/AlphaButton';
import { AlphaCard } from '@/components/alpha/AlphaCard';
import { AlphaGrid } from '@/components/alpha/AlphaGrid';
import { AlphaHeader } from '@/components/alpha/AlphaHeader';
import { SCENARIO } from '@/data/alphaScenario';
import { GameLogEntry, GameState, InventoryItem } from '@/types/game';

// ============================================================================
// TYPES & HELPERS
// ============================================================================

interface RawGameData {
    id: number;
    code: string;
    state: string;
    created_at: string;
    updated_at: string;
}

interface WinnerData {
    id: number;
    code: string;
    duration: number;
    date: string;
    playerCount: number;
}

const formatDuration = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
};

const PLAYABLE_STEPS = SCENARIO.steps.filter((s, index) => index < SCENARIO.steps.length - 1);
const STANDARD_STEP_DURATION = 300;

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================

export default function AnalyticsPage() {
    const router = useRouter();
    const [games, setGames] = useState<RawGameData[]>([]);
    const [loading, setLoading] = useState(true);

    const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

    const fetchGames = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch(`${API_BASE}/game/list`);
            const json = await res.json();
            if (json.status) {
                setGames(json.data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [API_BASE]);

    useEffect(() => {
        void fetchGames();
    }, [fetchGames]);

    // --- MOTEUR D'ANALYSE ---
    const stats = useMemo(() => {
        const now = Date.now();

        // 1. KPI GLOBAUX
        let totalGames = 0;
        let victories = 0;
        let defeats = 0;
        let totalPlayTime = 0;
        let totalPlayers = 0;

        // Leaderboard
        const winners: WinnerData[] = [];

        // 2. ADMIN & SYSTÈME
        let totalAdminSkips = 0;
        let totalAdminHints = 0;
        const moduleUsage: Record<string, number> = {};

        // 3. INVENTAIRE
        // Map: ItemID => { count: nombre de fois trouvé, name: nom de l'objet }
        const inventoryStats: Record<string, { count: number; name: string }> = {};

        const clueCountDist: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
        let totalCluesFoundAccumulator = 0;

        // 4. STATS PAR ÉTAPE
        const stepStats: Record<
            number,
            {
                totalTime: number;
                count: number;
                drops: number;
            }
        > = {};

        PLAYABLE_STEPS.forEach((_, idx) => {
            stepStats[idx + 1] = { totalTime: 0, count: 0, drops: 0 };
        });

        // --- BOUCLE PRINCIPALE ---
        games.forEach((game) => {
            let state: GameState;
            try {
                const rawState = JSON.parse(game.state);
                state = typeof rawState === 'string' ? JSON.parse(rawState) : rawState;
            } catch (e) {
                console.error('error : ', e);
                return;
            }

            if (!state.players || state.players.length === 0) return;

            const startTime = state.startTime || new Date(game.created_at).getTime();
            const lastUpdate = new Date(game.updated_at).getTime();
            const playedDuration = lastUpdate - startTime;

            if (playedDuration < 60000 && state.step <= 1) return;

            // --- ETAT ---
            const isWin = state.step === SCENARIO.steps.length;
            const maxDurationAllowed =
                SCENARIO.defaultDuration * 1000 + (state.bonusTime || 0) * 60 * 1000;
            const isRecent = now - lastUpdate < 30 * 60 * 1000;
            const isTimeOver = playedDuration >= maxDurationAllowed;

            if (!isWin && !isTimeOver && isRecent) return;

            // --- COMPUTATION ---
            totalGames++;
            totalPlayers += state.players.length;

            const cluesFound = state.inventory?.length || 0;
            const safeClueCount = Math.min(cluesFound, 4);
            clueCountDist[safeClueCount] = (clueCountDist[safeClueCount] || 0) + 1;
            totalCluesFoundAccumulator += cluesFound;

            // === [CORRECTION ICI] ===
            // On remplit le détail des objets trouvés
            if (state.inventory && Array.isArray(state.inventory)) {
                state.inventory.forEach((item: InventoryItem) => {
                    if (!inventoryStats[item.id]) {
                        inventoryStats[item.id] = { count: 0, name: item.name };
                    }
                    inventoryStats[item.id].count++;
                });
            }
            // ========================

            if (isWin) {
                victories++;
                totalPlayTime += playedDuration;
                winners.push({
                    id: game.id,
                    code: game.code,
                    duration: playedDuration,
                    date: new Date(game.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                    }),
                    playerCount: state.players.length,
                });
            } else {
                defeats++;
                if (stepStats[state.step]) stepStats[state.step].drops++;
            }

            if (state.logs && Array.isArray(state.logs)) {
                state.logs.forEach((log: GameLogEntry) => {
                    if (log.type === 'ADMIN') {
                        if (log.message?.includes('Skip')) totalAdminSkips++;
                        if (log.message?.includes('MESSAGE')) totalAdminHints++;
                    }
                    if (log.type === 'PLAYER' && log.message?.startsWith('Module:')) {
                        const modName = log.message.split(':')[1]?.trim() || 'inconnu';
                        moduleUsage[modName] = (moduleUsage[modName] || 0) + 1;
                    }
                });
            }

            if (state.history && Array.isArray(state.history)) {
                state.history.forEach((entry) => {
                    const stepNum = entry.step;
                    if (stepStats[stepNum]) {
                        stepStats[stepNum].totalTime += entry.duration;
                        stepStats[stepNum].count++;
                    }
                });
            }
        });

        const avgTime = victories > 0 ? totalPlayTime / victories : 0;
        const winRate = totalGames > 0 ? (victories / totalGames) * 100 : 0;
        const avgCluesPerGame = totalGames > 0 ? totalCluesFoundAccumulator / totalGames : 0;

        winners.sort((a, b) => a.duration - b.duration);
        const top5Winners = winners.slice(0, 5);

        let hardestStep = { id: 0, avg: 0, drops: 0 };
        Object.entries(stepStats).forEach(([stepIdStr, data]) => {
            const stepId = parseInt(stepIdStr);
            const avg = data.count > 0 ? data.totalTime / data.count : 0;
            const difficultyScore = avg + data.drops * 120;
            if (difficultyScore > hardestStep.avg + hardestStep.drops * 120) {
                hardestStep = { id: stepId, avg, drops: data.drops };
            }
        });

        // Trier les objets par fréquence
        const sortedInventory = Object.values(inventoryStats).sort((a, b) => b.count - a.count);

        const sortedModules = Object.entries(moduleUsage)
            .sort(([, a], [, b]) => b - a)
            .map(([name, count]) => ({ name, count }));

        return {
            totalGames,
            totalPlayers,
            victories,
            defeats,
            avgTime,
            winRate,
            avgCluesPerGame,
            clueCountDist,
            top5Winners,
            stepStats,
            hardestStep,
            totalAdminSkips,
            totalAdminHints,
            sortedModules,
            sortedInventory,
        };
    }, [games]);

    if (loading)
        return (
            <div className="text-brand-emerald flex h-screen animate-pulse items-center justify-center font-mono">
                INITIALISATION DU PROTOCOLE D'ANALYSE...
            </div>
        );

    const hardestStepData = SCENARIO.steps[stats.hardestStep.id - 1];
    const hardestStepTitle = hardestStepData ? hardestStepData.title : 'Aucune donnée';

    return (
        <div className="min-h-screen pb-20">
            <AlphaHeader
                title="CENTRE D'ANALYSE"
                subtitle={`RAPPORT SUR ${stats.totalGames} SESSIONS TERMINÉES`}
            />

            <div className="container mx-auto px-4 pt-8">
                <div className="mb-8">
                    <AlphaButton variant="ghost" onClick={() => router.push('/mc-admin')}>
                        <ArrowLeftIcon className="mr-2 h-4 w-4" /> Retour Dashboard
                    </AlphaButton>
                </div>

                {/* --- GRILLE PRINCIPALE --- */}
                <AlphaGrid
                    className={'auto-rows-min grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4'}
                >
                    {/* LIGNE 1 : KPI & ADMIN */}
                    <AlphaCard
                        title="Performance Globale"
                        icon={TrophyIcon}
                        className="col-span-1 h-full md:col-span-2 lg:col-span-3"
                    >
                        <div className="flex h-full flex-col justify-between">
                            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                                <StatBox
                                    label="Total Sessions"
                                    value={stats.totalGames}
                                    sub={`${stats.totalPlayers} agents`}
                                />
                                <StatBox
                                    label="Taux de Réussite"
                                    value={`${stats.winRate.toFixed(1)}%`}
                                    color={
                                        stats.winRate > 50
                                            ? 'text-brand-emerald'
                                            : 'text-brand-error'
                                    }
                                />
                                <StatBox
                                    label="Temps Moyen"
                                    value={formatDuration(stats.avgTime)}
                                    icon={<ClockIcon className="h-4 w-4" />}
                                />
                                <StatBox
                                    label="Moyenne Indices"
                                    value={stats.avgCluesPerGame.toFixed(1)}
                                    icon={<PuzzlePieceIcon className="h-4 w-4" />}
                                    sub="/ 4 indices"
                                />
                            </div>

                            <div className="mt-8">
                                <div className="text-muted mb-2 flex justify-between text-xs font-bold uppercase">
                                    <span>Distribution Victoires / Défaites</span>
                                    <span>{stats.totalGames} parties</span>
                                </div>
                                <div className="bg-surface-highlight flex h-4 w-full overflow-hidden rounded-full">
                                    {stats.totalGames > 0 && (
                                        <>
                                            <div
                                                style={{
                                                    width: `${(stats.victories / stats.totalGames) * 100}%`,
                                                }}
                                                className="bg-brand-emerald h-full transition-all duration-1000 ease-out"
                                            />
                                            <div
                                                style={{
                                                    width: `${(stats.defeats / stats.totalGames) * 100}%`,
                                                }}
                                                className="bg-brand-error h-full transition-all duration-1000 ease-out"
                                            />
                                        </>
                                    )}
                                    {stats.totalGames === 0 && (
                                        <div className="bg-surface h-full w-full opacity-50" />
                                    )}
                                </div>
                                <div className="mt-2 flex justify-center gap-4">
                                    <LegendItem
                                        color="bg-brand-emerald"
                                        label={`Victoires (${stats.victories})`}
                                    />
                                    <LegendItem
                                        color="bg-brand-error"
                                        label={`Défaites (${stats.defeats})`}
                                    />
                                </div>
                            </div>
                        </div>
                    </AlphaCard>

                    <AlphaCard
                        title="Admin Tools"
                        icon={WrenchIcon}
                        className="col-span-1 h-full md:col-span-2 lg:col-span-1"
                    >
                        <div className="flex h-full flex-col justify-center gap-4 py-2">
                            <div className="bg-surface-highlight rounded border border-white/5 p-4 text-center">
                                <div className="text-brand-orange text-3xl font-black">
                                    {stats.totalAdminSkips}
                                </div>
                                <div className="text-muted text-[10px] font-bold tracking-widest uppercase">
                                    Force Skips
                                </div>
                            </div>
                            <div className="bg-surface-highlight rounded border border-white/5 p-4 text-center">
                                <div className="text-brand-blue text-3xl font-black">
                                    {stats.totalAdminHints}
                                </div>
                                <div className="text-muted text-[10px] font-bold tracking-widest uppercase">
                                    Messages envoyés
                                </div>
                            </div>
                        </div>
                    </AlphaCard>

                    <div className="col-span-1 flex flex-col gap-6 md:col-span-1 lg:col-span-2">
                        {/* LIGNE 2 : LEADERBOARD vs DÉTAILS */}
                        {/* Colonne Gauche (Leaderboard) */}
                        <AlphaCard
                            title="Top 5 - Hall of Fame"
                            icon={StarIcon}
                            className="col-span-1 h-full min-h-[400px] md:col-span-1 lg:col-span-2"
                            contentClassName="p-0 flex flex-col h-full"
                        >
                            <div className="custom-scrollbar flex-1 overflow-y-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-surface-highlight text-muted sticky top-0 text-xs uppercase backdrop-blur-md">
                                        <tr>
                                            <th className="px-4 py-3">Rang</th>
                                            <th className="px-4 py-3">Code</th>
                                            <th className="px-4 py-3 text-right">Temps</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {stats.top5Winners.length > 0 ? (
                                            stats.top5Winners.map((win, idx) => (
                                                <tr
                                                    key={win.id}
                                                    className="group transition-colors hover:bg-white/5"
                                                >
                                                    <td className="px-4 py-3">
                                                        <div
                                                            className={clsx(
                                                                'flex h-6 w-6 items-center justify-center rounded-full text-xs font-black',
                                                                idx === 0
                                                                    ? 'bg-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.5)]'
                                                                    : idx === 1
                                                                      ? 'bg-gray-400 text-black'
                                                                      : idx === 2
                                                                        ? 'bg-orange-700 text-white'
                                                                        : 'bg-surface text-muted'
                                                            )}
                                                        >
                                                            {idx + 1}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="text-brand-emerald font-mono font-bold">
                                                            {win.code}
                                                        </div>
                                                        <div className="text-muted flex items-center gap-2 text-[10px]">
                                                            <span>{win.date}</span>
                                                            <span>•</span>
                                                            <span>{win.playerCount} Joueurs</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold text-white">
                                                        {formatDuration(win.duration)}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td
                                                    colSpan={3}
                                                    className="text-muted py-20 text-center italic"
                                                >
                                                    Aucune victoire enregistrée pour le moment.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </AlphaCard>

                        {/* 3. Détail des Indices (Bas - Liste Complète) */}
                        {/* Sorti de la grille précédente pour prendre toute la largeur */}
                        <AlphaCard
                            title="Détail des Indices Récupérés"
                            icon={PuzzlePieceIcon}
                            className="flex-1"
                        >
                            <div className="custom-scrollbar max-h-[200px] space-y-4 overflow-y-auto pr-2">
                                {stats.sortedInventory.length > 0 ? (
                                    stats.sortedInventory.map((item, idx) => {
                                        const percentage =
                                            stats.totalGames > 0
                                                ? (item.count / stats.totalGames) * 100
                                                : 0;
                                        return (
                                            <div key={idx} className="space-y-1">
                                                <div className="flex justify-between text-xs">
                                                    <span className="truncate pr-2 text-white">
                                                        {item.name}
                                                    </span>
                                                    <span className="text-brand-emerald font-mono whitespace-nowrap">
                                                        {Math.round(percentage)}%
                                                    </span>
                                                </div>
                                                <div className="bg-surface-highlight h-1.5 w-full overflow-hidden rounded-full">
                                                    <div
                                                        className="bg-brand-emerald h-full"
                                                        style={{ width: `${percentage}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="text-muted flex flex-col items-center justify-center py-8 opacity-50">
                                        <PuzzlePieceIcon className="mb-2 h-8 w-8" />
                                        <p className="text-center text-xs">Aucun objet récupéré</p>
                                    </div>
                                )}
                            </div>
                        </AlphaCard>
                    </div>

                    {/* Colonne Droite (Wrapper) */}
                    <div className="col-span-1 flex flex-col gap-6 md:col-span-1 lg:col-span-2">
                        {/* 1. Quantité Indices (Haut) */}
                        <AlphaCard
                            title="Quantité d'Indices Trouvés"
                            icon={PuzzlePieceIcon}
                            className="shrink-0"
                        >
                            <div className="space-y-3">
                                {[0, 1, 2, 3, 4].map((count) => {
                                    const nbGames = stats.clueCountDist[count] || 0;
                                    const percentage =
                                        stats.totalGames > 0
                                            ? (nbGames / stats.totalGames) * 100
                                            : 0;
                                    return (
                                        <div key={count} className="flex items-center gap-3">
                                            <div className="w-8 text-right text-xs font-bold text-white">
                                                {count}{' '}
                                                <span className="text-muted font-normal">/4</span>
                                            </div>
                                            <div className="bg-surface-highlight relative h-5 flex-1 overflow-hidden rounded">
                                                <div
                                                    className={clsx(
                                                        'flex h-full items-center pl-2 text-[9px] font-bold text-black transition-all duration-500',
                                                        count === 4
                                                            ? 'bg-brand-emerald'
                                                            : 'bg-brand-blue'
                                                    )}
                                                    style={{ width: `${Math.max(percentage, 0)}%` }}
                                                >
                                                    {percentage > 12 &&
                                                        `${Math.round(percentage)}%`}
                                                </div>
                                            </div>
                                            <div className="text-muted w-8 text-right text-[10px]">
                                                {nbGames}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </AlphaCard>

                        {/* 2. Friction & Modules (Milieu - Côte à côte) */}
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                            {/* Point de Rupture */}
                            <AlphaCard
                                title="Point de Rupture"
                                icon={ExclamationCircleIcon}
                                className="border-brand-error/30 h-full"
                            >
                                <div className="flex h-full flex-col items-center justify-center py-2 text-center">
                                    <div className="bg-brand-error/10 mb-3 rounded-full p-3">
                                        <FireIcon className="text-brand-error h-8 w-8 animate-pulse" />
                                    </div>
                                    <div className="text-brand-error mb-1 text-xs font-bold tracking-widest uppercase">
                                        Étape Difficile
                                    </div>
                                    <div className="mb-1 text-xl leading-tight font-black text-white">
                                        #{stats.hardestStep.id} {hardestStepTitle}
                                    </div>
                                    <div className="text-muted text-xs">
                                        <span className="font-bold text-white">
                                            {stats.hardestStep.drops}
                                        </span>{' '}
                                        échecs fatals
                                    </div>
                                </div>
                            </AlphaCard>

                            {/* Top Modules */}
                            <AlphaCard title="Top Modules" icon={ChartBarIcon} className="h-full">
                                <div className="flex h-full flex-col justify-center gap-2">
                                    {stats.sortedModules.slice(0, 3).map((mod, idx) => (
                                        <div
                                            key={idx}
                                            className="bg-surface-highlight flex items-center justify-between rounded px-3 py-2"
                                        >
                                            <span className="text-muted max-w-[100px] truncate text-xs">
                                                {mod.name}
                                            </span>
                                            <span className="text-brand-blue text-xs font-bold">
                                                {mod.count}
                                            </span>
                                        </div>
                                    ))}
                                    {stats.sortedModules.length === 0 && (
                                        <p className="text-muted text-center text-[10px] italic">
                                            Aucune donnée
                                        </p>
                                    )}
                                </div>
                            </AlphaCard>
                        </div>
                    </div>

                    {/* LIGNE 3 : TABLEAU DÉTAILLÉ (Pleine largeur) */}
                    <AlphaCard
                        title="Analyse Détaillée par Épreuve"
                        icon={ChartBarIcon}
                        className={'col-span-1 md:col-span-2 lg:col-span-4'}
                    >
                        <div className="bg-surface-highlight/50 mb-6 grid grid-cols-1 gap-4 rounded-lg border border-white/5 p-4 md:grid-cols-3">
                            <LegendBox
                                title="Temps Moyen"
                                icon={<ClockIcon className="text-brand-blue h-4 w-4" />}
                                desc="Durée moyenne sur cette étape (réussite uniquement)."
                            />
                            <LegendBox
                                title="Écart vs Standard"
                                icon={<BoltIcon className="text-brand-yellow h-4 w-4" />}
                                desc={`Différence vs idéal (${STANDARD_STEP_DURATION / 60}min). Rouge = lent, Vert = rapide.`}
                            />
                            <LegendBox
                                title="Taux d'Échec"
                                icon={
                                    <ExclamationCircleIcon className="text-brand-error h-4 w-4" />
                                }
                                desc="% de parties perdues définitivement à cette étape."
                            />
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="text-muted border-b border-white/10 text-xs tracking-wider uppercase">
                                        <th className="py-3 pl-2">Étape</th>
                                        <th className="py-3">Nom de l'Épreuve</th>
                                        <th className="py-3 text-center">Temps Moyen</th>
                                        <th className="py-3 text-center">Écart</th>
                                        <th className="py-3 pr-2 text-right">Taux d'Échec</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {PLAYABLE_STEPS.map((step, idx) => {
                                        const stepId = idx + 1;
                                        const data = stats.stepStats[stepId];
                                        const avgSec =
                                            data && data.count > 0
                                                ? data.totalTime / data.count
                                                : 0;
                                        const diff = avgSec - STANDARD_STEP_DURATION;
                                        const dropRate =
                                            stats.totalGames > 0 && data
                                                ? (data.drops / stats.totalGames) * 100
                                                : 0;

                                        return (
                                            <tr
                                                key={stepId}
                                                className="group transition-colors hover:bg-white/5"
                                            >
                                                <td className="text-brand-emerald py-3 pl-2 font-mono font-bold transition-colors group-hover:text-white">
                                                    #{stepId}
                                                </td>
                                                <td className="py-3">
                                                    <div className="font-bold text-white">
                                                        {step.title}
                                                    </div>
                                                    <div className="text-muted flex items-center gap-1 text-[10px] font-normal">
                                                        {step.componentId}
                                                    </div>
                                                </td>
                                                <td className="text-muted py-3 text-center font-mono">
                                                    {avgSec > 0
                                                        ? formatDuration(avgSec * 1000)
                                                        : '-'}
                                                </td>
                                                <td className="py-3 text-center">
                                                    {avgSec > 0 ? (
                                                        <span
                                                            className={clsx(
                                                                'rounded border px-2 py-0.5 text-[10px] font-bold',
                                                                diff > 60
                                                                    ? 'bg-brand-error/10 text-brand-error border-brand-error/20'
                                                                    : diff < -60
                                                                      ? 'bg-brand-emerald/10 text-brand-emerald border-brand-emerald/20'
                                                                      : 'text-muted border-transparent bg-white/5'
                                                            )}
                                                        >
                                                            {diff > 0 ? '+' : ''}
                                                            {Math.round(diff)}s
                                                        </span>
                                                    ) : (
                                                        '-'
                                                    )}
                                                </td>
                                                <td className="py-3 pr-2 text-right">
                                                    {data && data.drops > 0 ? (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <div className="bg-surface-highlight h-1.5 w-16 overflow-hidden rounded-full">
                                                                <div
                                                                    style={{
                                                                        width: `${Math.min(dropRate, 100)}%`,
                                                                    }}
                                                                    className="bg-brand-error h-full"
                                                                />
                                                            </div>
                                                            <span className="text-brand-error text-xs font-bold">
                                                                {Math.round(dropRate)}%
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted/20 text-xs">
                                                            --
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </AlphaCard>
                </AlphaGrid>
            </div>
        </div>
    );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const StatBox = ({
    label,
    value,
    sub,
    color = 'text-white',
    icon,
}: {
    label: string;
    value: string | number;
    sub?: string;
    color?: string;
    icon?: React.ReactNode;
}) => (
    <div className="bg-surface-highlight flex h-full flex-col items-center justify-center rounded-lg border border-white/5 p-4 text-center transition-all hover:border-white/20">
        <div className="text-muted mb-1 flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase">
            {icon} {label}
        </div>
        <div className={clsx('text-2xl font-black', color)}>{value}</div>
        {sub && <div className="mt-1 text-[10px] text-gray-500">{sub}</div>}
    </div>
);

const LegendItem = ({ color, label }: { color: string; label: string }) => (
    <div className="text-muted flex items-center gap-2 text-xs">
        <div className={`h-2 w-2 rounded-full ${color}`} />
        <span>{label}</span>
    </div>
);

const LegendBox = ({
    title,
    icon,
    desc,
}: {
    title: string;
    icon: React.ReactNode;
    desc: string;
}) => (
    <div className="flex gap-3">
        <div className="mt-0.5 shrink-0">{icon}</div>
        <div>
            <h4 className="mb-1 text-xs font-bold text-white uppercase">{title}</h4>
            <p className="text-muted text-[10px] leading-tight">{desc}</p>
        </div>
    </div>
);
