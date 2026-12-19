# The Germs™ — Your Own Sims, but Germs

Day 19, “Your own Sims”, for [Advent of AI Slop](https://advent-of-slop.quesma.com/day/19/).

**Play: https://jakozaur.github.io/advent-of-slop-19-your-own-sims/**

A Sims-style life simulator where the household is germs living in a four-room dollhouse
(kitchen, bathroom, living room, sponge nursery). There are no human interactions — humans
are weather. Germs have inverted Sims needs (Hunger, **Filth**, Energy, Social, Fun), plumbobs,
Simlish speech bubbles, and life goals nobody asked for.

- Click a germ to inspect its name, strain, needs, health, mood and infection count.
- Germs seek out the Fridge (back), Bin of Glory, Toilet of Dreams, Toothbrush Disco,
  Warm Sponge Bed and the Doorknob — Grand Central for all transmission.
- When germs gossip, gossip spreads: strains transmit on contact and occasionally mutate
  into things like *Glitter Sneezewave* or *Extra-Moist Giggleplague*.
- Happy germs divide by mitosis. Old or over-cleaned germs become ghosts (briefly, as particles).
- Torment/treat buttons: 🤧 Sneeze!, 🍕 Drop pizza, 🦠 Add germ, 🪩 Doorknob party,
  🧼 HANDWASH (bathroom catastrophe) and 🧴 Disinfectant (localised meteor).
- Speed controls (pause / 1× / 2× / 4×), a day clock, colony stats, strain census,
  population chart and a household news ticker (“A toddler licked the doorknob. Morale soars.”).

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

Built in one shot with Muse Wonder 1.0 running in T3 Code (Cursor harness), directed by
Jacek Migdal, who specified: funny Sims, but germs spreading instead of human interactions.
The agent created the repository from the template, enabled GitHub Pages from GitHub Actions,
wrote the simulation, verified `pnpm build`, screenshotted the running page for
`public/preview.png` (1200×630), and pushed to `main`. Token count was not tracked for this run.
