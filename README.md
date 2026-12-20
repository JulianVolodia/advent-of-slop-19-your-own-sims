# Your own Sims

Made for [Advent of AI Slop](https://advent-of-slop.quesma.com), day 19: "Your own Sims. Create a Sims-like simulation
of a school, a café or some exotic place."

This one is a beach bay. There are no hazards: a Sim walks on the sand, lies on a lounger and looks at the ships
sailing across the bay.

Controls: click the sand to walk. Click a lounger to lie down and watch the ships. Click the luneta (a handheld
spyglass) to look at them through it. Click the beach bar on the left to eat a snack, or the toilet at the bottom of
the bay to use it. Five needs, Relax, Fun, Energy, Food and Bladder, change with what the Sim does. The sun goes down
slowly over the bay and comes back up. A need turns yellow below 50% and red below 20%.

Endings: if all five needs reach 99% at the same time, the Sim is happy and a splash screen wishes you well: water,
exercise, a Happy New Year and a merry Christmas Eve. If any need reaches 0%, the game ends with "hmm... czy może być
inne zakończenie?" Either way, "Play again" starts over.

## Sources

No external data, pictures or sounds. Everything is drawn in code on a canvas.

## How it was made

Built with Claude Haiku 5.5 (Anthropic's model) in Claude Code, from the day's task and a few follow-up messages.
Plain TypeScript and the HTML canvas, no game library. Built with Vite and pnpm, published with GitHub Pages. Tokens
used: not measured.
