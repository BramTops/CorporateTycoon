# CorporateTycoon: gameplan

Status: playable browser prototype, solo and multiplayer. **Current choice** = built and open to change. **Proposed** = not built.

## Vision

You run a company that makes one product. Take over the world market region by region, with a better product, a lower price or a louder voice. A game lasts an evening; every month has a decision.

Keep from the original: the clear triangle of making, inventing and advertising, the map as the place where it all happens, the dry humour. Fix: one winning recipe, unclear buttons, no explanation.

## Reference: The Corporate Machine

Stardock, 2001, designed by Brad Wardell. Sold in Europe as Business Tycoon. Successor to Entrepreneur (1997).

| Subject | In the original |
|---|---|
| Industries | Aircraft, computers, cars, soft drinks; up to 8 companies |
| Start | A garage and office in one region, one sales executive, a speciality that works twice as well |
| Winning | 55 to 65% of the market on the last day of a year, from year 5. Shares start again every year |
| Map | Investigate regions first ($100,000, 3 to 10 weeks). Every region has wealth, desires, sometimes a resource |
| Executives | Supply shops in their region and 2 around it, with less effect further away. New ones come with yearly sales |
| Sites | Factory, engineering, marketing, sales, recreation, training, store, intelligence. Morale drops when you lose the region |
| Marketing | Print, radio and TV, each positive or against a rival. Campaigns are pieces on the map |
| Research | Technologies raise product qualities or make it cheaper. Queue of 4 |
| Cards | Direct action cards, paid with 5 resources that you get by leading regions with a resource centre |

What players said:
- Good: easy to start, humour, the race for regions, short games.
- Bad: the same opening wins every time (stockpile, then undercut), buttons without labels, no tutorial, the company store seems to do nothing.

**Not found:** the manual, the full card list, the technology trees and the qualities of cars and drinks. Those are our own design. Names, texts and art are ours everywhere: rules can be shared, assets and texts cannot.

## Current choices

| Subject | Choice |
|---|---|
| World | 75 regions, made by merging and splitting countries. Small neighbours are merged, large countries split |
| Time | 1 day per half second at 1×, up to 8×. A year has 52 weeks and takes 3 minutes at 1× |
| Demand | Per region: size × wealth × economy × shops that carry you × appeal. Appeal = how well your qualities, with campaigns, match the desires, against your price |
| Rising bar | Customers expect 7.5% more every year, so an old product fades |
| Price | One price everywhere. The production screen shows the demand at a new price before you set it |
| Specialities | Manufacturing 2× labour, Engineering 2× research, Marketing 2× points, full effect next door and +22% image |
| Morale | 0 to 100%, changes output by up to a factor of 2. Recreation raises it, losing the lead in the site's region lowers it |
| Rivals | Use exactly the player's commands. Difficulty changes speed and care |
| Cards | 18, also dirty ones (sabotage, strike, spying). Hand of 2 to 7 |
| Losing | 26 weeks in the red, or a rival who wins |
| Playing together | 2 to 8 companies, people and computers mixed, by link. No accounts |
| Shared clock | Everybody may pause and change the speed. The clock stops 90 seconds after the last player leaves |
| Leaving | The computer runs your company until you come back. A room stays 30 days |
| Save | Solo: one autosave in the browser. Together: the room is the save |

## Interface

The original's structure, Orthodrome's look.

| Original | Here |
|---|---|
| Bar: menu, date, cash, title, share, resources | Same, plus speed buttons and the weekly result |
| Column of map views on the right | Leaders, presence, wealth, market size, share, bonus, desires, site suitability, and the excavator. With names and a legend |
| Console: info, region, minimap | Same. Info follows what you select |
| Six screen buttons | World, site, production, marketing, research, statistics |
| Screens leave part of the map free | Same; the globe moves to the middle of what is left |
| Isometric company site, pixel art | The whole screen, in 3D. Turn and zoom, pick a building, preview the upgrade, watch the scaffold rise |
| Product drawing | 3D model on a turntable: 3 generations per industry |
| Cards at the bottom left | Same. A green edge means you can pay for it |
| Left click selects, right click sends | Same, plus a "Send here" button |
| Yearly report | Same, with "don't show again" |

Added: first steps checklist, tooltips, warning dot on a screen that needs you, "Match demand" for workers.

Colour is never the only sign for a company: initials stand next to it, because 8 colours cannot all be kept apart by colour-blind players.

## Technical direction

- TypeScript, React, Three.js, Vite, as in Orthodrome.
- The simulation has no rendering and is plain data with a seed: it saves as JSON, runs without a browser and can later run on a server.
- All 3D models are ours, written in code (`src/site/models`): no files to load, and they take the company colour.
- All balance is in `src/sim/data.ts`. Test a change with `npm run simtest`.
- The globe is a copy of Orthodrome's. **Proposed:** a shared package once both games are stable.

## Multiplayer

- A room is one list of events in Redis: who joined, clock changes, and commands. Every browser plays the same simulation from that list. The game state itself is never sent or stored.
- A command counts 2.5 seconds after it is sent, for everybody at the same moment. Your own screen shows it at once. If one arrives late, the browser goes back and replays.
- Storage: the Upstash database that already holds Orthodrome's scores, with its own prefix (`tycoon:`). Browsers ask for news every few seconds; that costs 1 Redis command.
- **Room for growth (estimate):** about 2,300 commands per player per hour, and 500,000 free per month: about 215 player-hours, or 27 evenings of 4 players for 2 hours. Storage is no limit (about 1 MB for a game of 16 years with 3 busy players).
- **Risk:** over the limit, Orthodrome's scores fail too. A separate database removes that.
- **Known limits:** the rules of the simulation are checked, but every browser knows the whole state, so a cheater can look at rivals' numbers. After an update of the simulation, running rooms may continue differently. **Proposed:** store a version per room.

## Balance now

Computer players against each other (a good player does better):
- Beginner: a normal bot wins in year 6.
- Easy and Normal: no winner within 14 years among equals; the leader has 38 to 48% with 2 or 3 rivals.
- Engineering is the strongest speciality for the computer. Manufacturing and Marketing fall behind in games with many rivals and sometimes go bankrupt.

## Milestones

1. **Prototype (now).** All screens, four industries, rivals, cards, saving, 3D sites and products, multiplayer.
2. **Feel.** Play it, then tune: pace, specialities, prices, how fast the first year moves.
3. **Character.** Advisors with opinions, rival CEOs who react, more humour, events.
4. **Depth.** More cards, contracts, several products or price per region.
5. **Release.** Music, tutorial, more saves, scenarios, final name.

## Open questions

- Is one price for the world enough, or a price per region?
- Must a game be able to end sooner (the original: 1 to 2 hours)? Now about 20 minutes per 6 years at 1×.
- Is Engineering too strong for a human player as well?
- How dirty may the cards be?
- Together: may everybody pause, or only by vote? Is a time limit per game needed?
- Teams, or a chat?
- Name: "The Corporate Machine" and "Business Tycoon" are not ours. Is CorporateTycoon free to use?

## Sources

- [Wikipedia: The Corporate Machine](https://en.wikipedia.org/wiki/The_Corporate_Machine) and [Entrepreneur](https://en.wikipedia.org/wiki/Entrepreneur_(video_game))
- [Steam page](https://store.steampowered.com/app/351080) with screenshots and reviews, and [the walkthrough on Steam](https://steamcommunity.com/sharedfiles/filedetails/?id=524251761)
- Greg Boyko's Entrepreneur pages: [walkthrough](https://www.andrews.edu/~boyko/ent/walkthrough.html), [building upgrades](https://www.andrews.edu/~boyko/ent/building_upgrades.html)
- [Entrepreneur demo readme](https://discmaster.textfiles.com/view/21540/07-Games.zip/entdemo.zip/readme.txt)
- Reviews: [IGN](https://www.ign.com/articles/2001/08/09/the-corporate-machine), [Quarter to Three](https://quartertothree.com/reviews/corporate_machine/cm_review.shtml)
