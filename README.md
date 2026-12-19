# The Germs™ — Your Own Sims, but Germs

Day 19, “Your own Sims”, for [Advent of AI Slop](https://advent-of-slop.quesma.com/day/19/).

**Play: https://jakozaur.github.io/advent-of-slop-19-your-own-sims/**

A Sims-style life simulator where the household is germs in a four-room dollhouse
(kitchen, bathroom, living room, sponge nursery). No human interactions — humans are weather.

## The game (simplified after playtesting)

**🏆 Quest: beat the BIG WASH.** Before midnight, grow the colony to **30 germs** and discover
**2 mutations** — then survive the Big Wash with **10+ germs**. You get a score, a win/lose
card, and a fresh colony button. After that, free play.

Three buttons, three needs, twelve germs you might actually remember:

- **🤧 Sneeze!** imports 6 new citizens · **🍕 Drop pizza** drops an actual pizza germs stampede to
  and eat · **🧼 HANDWASH** floods the bathroom (germs get a warning and flee). All on cooldowns.
- Every germ has 3 needs (🍔 Food, 💩 Filth, 😴 Energy — hygiene is inverted, showers are trauma),
  a plumbob, a Simlish vocabulary, and **one personality trait with a real effect**:
  Soap-dodger, Doorknob gossip, Crumb hoarder, or Fast divider.
- Click a germ to meet it; **drag** it somewhere rude (the shower, the doorknob).
- Gossip spreads strains, and strains are real: each has a spread rate, and mutations grant an
  inherited power — soap-resistant, super-spreader, fast-dividing, or hardy — announced with a banner.
- The news log only reports things that actually happened in the simulation.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/; must pass before a push
```

## Sources

- No external data, pictures or sounds. Every germ, room and emoji furnishing is drawn
  in code (Canvas 2D) in `src/main.ts`; emoji are your operating system's.
- Template, badge and GitHub Pages workflow: [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template).

## How it was made

Built with Muse Wonder 1.0 in T3 Code (Cursor harness), directed by Jacek Migdal:
funny Sims, but germs spreading instead of human interactions. A second pass implemented
held-out reviews from two independent subagents (a casual gamer and a Hacker News sceptic):
they demanded a goal, fewer buttons and needs, fewer-but-bigger germs, real mutations,
a pizza that exists, and bug fixes — all implemented and re-verified in a real browser
(full quest run to the Big Wash ending). Token count was not tracked.
