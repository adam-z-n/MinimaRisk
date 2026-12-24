# Lifelines

Play at https://adam-z-n.github.io/MinimaRisk/. On an iPhone, open it in Safari and choose Share, then Add to Home Screen.

It works without a connection after the first visit. Updates download in the background and show the next time you open it.

To run it locally (needs Node 24 or newer):

    npm install
    npm run dev

    npm run check       # types
    npm test            # rule tests, and a step-by-step match with the prototype
    npm run simulate    # plays full games to measure balance on both levels (a minute or two)

## First message for Claude Code

> Read CLAUDE.md and everything in docs/. Play through prototype/ enough to understand it, and run the tests. Then recommend a platform for a phone game, with the tradeoffs, and propose a plan for step 1 of docs/plan.md. Don't write code until I approve the plan.
