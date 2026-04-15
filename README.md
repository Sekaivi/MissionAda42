# Mission Ada 42

Application Next.js + Tailwind CSS + TypeScript.
Backend PHP.

---

## Escape Game

## Description

L'IUT est en danger à cause d'un virus qui menace de s’activer à tout moment !
L'élève à l'origine du virus a créé un parcours pour vous mettre à l’épreuve. Il a demandé que ce soit des étudiants en première année qui le résolvent.
C'est à vous de suivre les puzzles de cet individu mal intentionné.
Heureusement, vous ne serez pas seuls ! Messieurs Romanens, Jacquot et Goguey serons là pour vous épauler tout au long de cette quête.
La survie de l’IUT et de MMI dépend uniquement de vous et vos capacités, bonne chance !

---

## À propos du projet

Ce projet a été mené en respectant au mieux les règles du framework NextJS.
Pour ce faire, un *linter* a été mis en place, permettant d'améliorer la reprise et la maintenabilité du code.
Il a été exécuté avant chaque commit et merge request majeure (pour faire office de pipeline manuelle), ce qui nous a épargné tout problème.
En plus de cela, *Prettier* harmonisait la structure du code, afin que tout le groupe ait un code harmonisé.

Les avantages de NextJS ont été exploités au mieux pour créer des composants et des hooks réutilisables dans tout l'escape game.
Les différentes étapes de l'escape game nécessitant un module du téléphone font appel aux mêmes hooks, assurant à nouveau une qualité de code et une maintenance optimales.

Cela a permis d'ajouter facilement des fonctionnalités supplémentaires, comme les boîtes dialogues, qui nécessitent un objet JSON listant les dialogues à afficher selon la phase du puzzle en cours.
Un hook dédié gère les transitions de phase (par exemple passer de 'playing' à 'win' si l'utilisateur a trouvé la solution), et déclenche automatiquement la boite de dialogue.
Le fichier `src/app/alpha/game/dialogue-test/page.tsx` est dédié à tester ces fonctionnalités uniquement.
D'ailleurs, en accédant à la page `/alpha`, vous accéderez à notre interface répertoriant les modules testés et approuvés.

Chaque puzzle est construit sur une même base, et sont répertoriés dans un registre qui simplifie leur intégration au scénario de l'escape game.
Les puzzles ont des phases par défaut (PuzzlePhases) et des propriétés communes (PuzzleProps) :

```js
// src/components/puzzles/PuzzleRegistry.tsx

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
```

La propriété `scripts` permet de passer un objet contenant les dialogues, comme expliqué précédemment. La clef est `TPhase` qui est une PuzzlePhases, et la valeur associée est un tableau contenant un ou plusieurs objets de dialogue (`DialogueLine`)

La propriété `onSolve` est l'élément majeur permettant une transition automatique d'un puzzle à un autre.
Pour vous l'expliquer, regardons rapidement le fichier `src/data/alphaScenario.ts` : il s'agit d'un objet définissant à quoi ressemblera le scénario de l'escape game.
`steps` détermine l'ordre des étapes du jeu. Le `componentId` renseigne quel composant de puzzle afficher. Grâce au typage et à la rigueur du TypeScript et à une organisation solide des entités, l'IDE propose automatiquement uniquement les composants renseignés dans le registre évoqué plus tôt, que voici :

```js
// src/components/puzzles/PuzzleRegistry.tsx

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
```

Il est très simple donc de rajouter ou modifier des étapes. Il suffit de créer une épreuve intégrant les `PuzzlePros` et le callback `onSolve`, qui est exécuté quand l'utilisateur termine l'étape avec succès.
Ce `onSolve` utilise une fonction du hook principal qui gère la logique de jeu (`src/hooks/useGameLogic.ts`) qui permet de soumettre une requête pour passer à l'étape suivante, `submitProposal()` :

```js
// src/app/page.tsx

onPuzzleSolve={(id, data) => {
    if (logic && currentMultiplayerStep) {
        const payload = data ? ` : ${JSON.stringify(data)}` : '';
        const source = id ? `[${id}] ` : '';
        void logic.submitProposal(
            pseudo,
            `${source}Solution pour "${currentMultiplayerStep.title}"${payload}`
        );
    }
}}
```

En multijoueur, cela envoie une notification à tous les participants. Si tous acceptent la requête, alors le hook `useGameLogic` passe à l'étape suivante (dans le `SCENARIO.steps`).
En mode solo, la requête est considérée comme acceptée par défaut, ainsi cela passe tout seul à la suite.
Nous obtenons alors une solution qui permet à notre escape game d'être très modulable, et de se mettre à jour tout seul. Impossible de tricher en modifiant l'url pour accéder à une épreuve via un ID, puisque que c'est un composant qui se met à jour tout seul en appelant le backend toutes les secondes (polling) pour récupérer l'état complet de la partie, mis à jour à chaque action importante par le `useGameLogic`.

Le `useGameLogic` permet de faire de nombreuses autres actions sur la partie en cours, voici toutes les méthodes qu'il offre :

```js
// src/hooks/useGameLogic.ts
return {
    gameState,
    updateState,
    error,
    currentStepIndex,
    currentScenarioStep,
    isGameWon,
    isTimeUp,
    timerEndTime,
    effectiveStartTime,
    currentTotalDuration,
    activePuzzleId,
    adminDialogueOpen,
    setAdminDialogueOpen,
    adminScript,
    setAdminScript,
    activeChallenge,
    handleChallengeResolved,
    submitProposal,
    rejectProposal,
    initiateNextStep,
    voteReady,
    confirmNextStep,
    submitModuleAction,
    isHost,
    leaveGame,
    addItemToInventory,
    newItemNotification,
    dismissItemNotification,
};
```

Grâce à sa robustesse, nous pouvons disposer d'un back-office complet qui nous offre le confort de modifier le temps restant, d'envoyer des notifications en direct, de lancer une perturbations qui ajoute une épreuve temporaire en plus, de forcer le passage à l'étape suivante, et d'avoir des logs en tant réel sur tout ce qu'il se passe dans la partie.

Pour accéder au back-office, ajoutez `/mc-admin` à la racine. Le mot de passe est `azerty` ^^'...
L'administrateur peut surveiller une partie et interagir avec. Une page de statistiques renseigne des informations quant au taux de réussite, au point de friction majeur, au temps mis par les équipes, etc. Un bouton permet d'y accéder, sinon rendez-vous sur `/mc-admin/stats`.

Concernant la logique du backend, elle est très simple :
une seule classe `Game.php` avec un seul CRUD et une seule table `Games` dans la base de données.
Elle contient 5 entrées :

- id
- code
- state
- created_at
- updated_at

Le state contient l'état complet de la partie. Il n'y a pas besoin de faire de vérification sur la construction de l'objet dans le backend, car le TypeScript dans le frontend est déjà assez rigide pour vérifier qu'il est construit de la bonne manière. Voici ce qu'il contient :

```js
// src/types/game.ts

export interface GameState {
    step: number;
    stepName: string;
    message: string;
    startTime: number;
    players: Player[];
    history: HistoryEntry[];
    pendingProposal: PendingProposal | null;
    lastModuleAction?: ModuleActionEvent | null;
    validationRequest?: ValidationRequest | null;
    lastUpdate: number;
    lastStepTime?: number;
    timestamp?: number;
    admin_command?: AdminCommand;
    active_challenge?: ChallengeCommand | null;
    bonusTime?: number;
    logs?: GameLogEntry[];
    inventory?: InventoryItem[];
}
```

Un polling a été mis en place pour que les utilisateurs puissent avoir une partie synchronisée, grâce à un appel toutes les secondes.


---

## Installation

Configurez votre machine pour utiliser pnpm à la place de npm :
`npm install -g pnpm@latest-10`

maintenant vous pourrez exécuter :

- `pnpm install` au lieu de `npm install`
- `pnpm dev` au lieu de `npm run dev`
- `pnpm build` au lieu de `npm run build`
- ...

Une fois les fichiers récupérés, exécutez `pnpm install` pour télécharger les dépendances.
Ensuite, pnpm dev pour lancer le projet en local.

---

Ci-dessous vous retrouverez des informations transmises à l'équipe au commencement du projet.

---

## Architectures et bonnes pratiques

### Règles de développement

1. Pages & Routing :
    - Le dossier src/app ne doit contenir que la logique de routing.
    - Créez un dossier pour chaque nouvelle page (ex: src/app/enigmes/page.tsx est accessible via /enigmes).

2. Composants :
    - Découpez votre interface ! Si un bloc de code est gros ou est utilisé deux fois, il doit devenir un composant dans src/components.

3. Liens et Images :
    - Pas de balise `<a>` ou `<img>` : Utilisez `<Link>` (de next/link) et `<Image />` (de next/image).

4. Tailwind CSS v4 :
    - Utilisez les classes Tailwind dans vos composants
    - Pour les couleurs récurrentes, créez des variables dans le `src/app/globals.css`
    - Pour avoir l'autocomplétion des classes Tailwind pendant la saisie, vérifiez vos plugins PhpStorm ou VsCode

Respectez au mieux l'architecture en place :

```
.
├── public
│       └── fichiers divers
├── src
│       ├── app
│       │       ├── pageX
│       │       │   └── page.tsx
│       │       ├── pageY
│       │       │       └── page.tsx
│       │       ├── favicon.ico
│       │       ├── globals.css
│       │       ├── layout.tsx
│       │       └── page.tsx
│       ├── components
│       ├── hooks
│       ├── lib
│       └── types
└── tsconfig.json
```

## Commandes disponibles

- `pnpm dev` : Lance le serveur de dev.
- `pnpm quality` : Formate et corrige le code (à lancer avant push). Lisez bien les retours, pour nettoyer manuellement les coquilles
- `pnpm build` : Compile pour la production.
- `pnpm start` : Lance la version de production (après un build).
