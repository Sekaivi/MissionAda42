import QuizPuzzleSimple from '@/components/SCENARIO/1-1-QuizPuzzle-simple/QuizPuzzle-simple';
import SpinPuzzleS1E2 from '@/components/SCENARIO/1-2-SpinPuzzle/SpinPuzzle';
import ChromaticPuzzleS1E3 from '@/components/SCENARIO/1-3-ChromaticGame/ChromaticPuzzle';
import QuizGameMorse from '@/components/SCENARIO/1-4-QuizGame-morse/QuizGame-morse';
import DNSPuzzle from '@/components/SCENARIO/2-1-DNSPuzzle/DNSPuzzle';
import IDEPuzzle from '@/components/SCENARIO/2-2-IDEPuzzle/IDEPuzzle';
import CodingPuzzleS2E3 from '@/components/SCENARIO/2-3-CodingPuzzle/CodingPuzzle';
import SecretCodePostIt from '@/components/SCENARIO/3-1-SecretCode-post-it/SecretCode-post-it';
import FirewallPuzzle from '@/components/SCENARIO/3-2-FirewallPuzzle/FirewallPuzzle';
import OrientationPuzzleS3E3 from '@/components/SCENARIO/3-3-OrientationPuzzle/OrientationPuzzle';
import GpsPuzzle from '@/components/SCENARIO/3-4-GpsPuzzle/GpsPuzzle';
import ChestCodePuzzleS4E1 from '@/components/SCENARIO/4-1-ChestCodePuzzle/ChestCodePuzzle';
import CoffreFin from '@/components/SCENARIO/4-2-CoffreFin/CoffreFin';
import { VictoryScreen } from '@/components/VictoryScreen';
import { ModuleId } from '@/data/modules';
import { DialogueLine } from '@/types/dialogue';
import { GameState } from '@/types/game';
import { ModalConfig } from '@/types/modal';

export interface ModuleAction {
    id: ModuleId;
    data: Record<string, unknown>;
    timestamp: number;
}

export interface PuzzleProps<TPhase extends string = string, TConfig = Record<string, unknown>> {
    onSolve: (id?: string | ModuleId, data?: Record<string, unknown>) => void;
    isSolved?: boolean;
    data?: GameState;
    scripts?: Partial<Record<TPhase, DialogueLine[]>>;
    puzzleConfig?: TConfig;
    modalConfig?: ModalConfig;
    lastModuleAction?: ModuleAction | null;
    sessionId?: string | null;
}

export type PuzzlePhases = 'idle' | 'intro' | 'playing' | 'win' | 'lose';

export const formatDuration = (ms: number) => {
    if (!ms || ms < 0) return '0m 0s';
    const totalSeconds = Math.floor(ms / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}m ${s}s`;
};

export const PUZZLE_COMPONENTS = {
    // étape 1
    'qcm-puzzle': QuizPuzzleSimple,
    'spin-puzzle': SpinPuzzleS1E2,
    'chromatic-puzzle': ChromaticPuzzleS1E3,
    'morse-puzzle': QuizGameMorse,

    // étape 2
    'dns-puzzle': DNSPuzzle,
    'ide-puzzle': IDEPuzzle,
    'coding-puzzle': CodingPuzzleS2E3,

    // étape 3
    'post-it-puzzle': SecretCodePostIt,
    'firewall-puzzle': FirewallPuzzle,
    'orientation-puzzle': OrientationPuzzleS3E3,
    'gps-puzzle': GpsPuzzle,

    // étape 4
    'chest-puzzle': ChestCodePuzzleS4E1,
    'antivirus-puzzle': CoffreFin,

    'victory-screen': VictoryScreen,
};
export type PuzzleComponentId = keyof typeof PUZZLE_COMPONENTS;
