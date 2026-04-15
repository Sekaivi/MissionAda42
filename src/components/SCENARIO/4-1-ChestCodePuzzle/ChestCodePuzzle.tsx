'use client';

import ChestCodePuzzle, { ChestCodePuzzlePhases } from '@/components/puzzles/ChestCodePuzzle';
import { PuzzleProps } from '@/components/puzzles/PuzzleRegistry';
import { CHARACTERS } from '@/data/characters';
import { DialogueLine } from '@/types/dialogue';
import { say } from '@/utils/dialogueUtils';

const CODE = [4, 2, 7, 1];

const SCRIPTS: Partial<Record<ChestCodePuzzlePhases, DialogueLine[]>> = {
    intro: [
        say(CHARACTERS.romanens, 'Le système est verrouillé. Il faut les 4 clés de chiffrement.', {
            emotion: 'neutral',
        }),
        say(
            CHARACTERS.romanens,
            'Chaque module te donnera un chiffre. Trouve les 4 et entre-les en bas.',
            { emotion: 'happy' }
        ),
    ],

    solved_quiz: [
        say(CHARACTERS.paj, 'Ah, le protocole HTTPS... Un classique.', { emotion: 'happy' }),
    ],
    solved_code: [
        say(CHARACTERS.unknown, "Sérieusement ? Un post-it collé sur l'écran ?", {
            emotion: 'scared',
        }),
        say(CHARACTERS.unknown, "C'est la faille de sécurité la plus vieille du monde...", {
            emotion: 'neutral',
        }),
    ],
    solved_maze: [
        say(CHARACTERS.paj, "Tu as traversé le pare-feu comme si c'était du beurre.", {
            emotion: 'happy',
        }),
    ],
    solved_password: [
        say(
            CHARACTERS.goguey,
            "Mot de passe craqué. On dirait que '123456' n'est plus à la mode.",
            {
                emotion: 'happy',
            }
        ),
    ],

    win: [
        say(CHARACTERS.paj, 'Super, vous avez réussi à ouvrir le coffre !', { side: 'right' }),
        say(CHARACTERS.romanens, 'On passe à la suite !', {
            emotion: 'happy',
        }),
    ],
};

// pour la config des 4 mini-jeux, voir dans : src/components/puzzles/ChestCodePuzzle.tsx
export default function ChestCodePuzzleS4E1({ isSolved, onSolve }: PuzzleProps) {
    return (
        <ChestCodePuzzle solution={CODE} scripts={SCRIPTS} onSolve={onSolve} isSolved={isSolved} />
    );
}
