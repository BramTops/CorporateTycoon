<img src="assets/icon.svg" width="64" height="64" alt="">

# CorporateTycoon

Browser prototype of a business strategy game in the spirit of The Corporate Machine (2001), on Orthodrome's globe. Design and sources: [gameplan.md](gameplan.md).

```
npm install
npm run dev        # play at http://localhost:5173 (?seed=123 replays a world)
npm run build      # type check and production build
npm run simtest -- games=3 years=14 difficulty=2 rivals=3 industry=cars   # computer players against each other
npm run nettest    # three players with a bad connection must end up in the same game
```

`simtest` also fails on broken numbers and on a save that continues differently. In the browser console, `sim` is the running game.

| Folder | What |
|---|---|
| `src/sim/` | The game without rendering. `data.ts`: all balance, buildings, campaigns, cards, technologies. `sim.ts`: state, commands, clock. `ai.ts`: rivals |
| `src/globe/` | Orthodrome's globe, with regions, markers and flights of this game. `world/` is a copy: only two colour lines in `shaders.ts` and the storage key in `fx.ts` differ |
| `src/site/` | The company site in 3D. `models/`: every building per level, grounds and products. `kit.ts`: shapes and colours to build them with. Preview while `npm run dev` runs: `/gallery.html?show=factory&view=back` |
| `src/net/` | Multiplayer. `room.ts`: from events to seats, clock and commands. `online.ts`: connection, prediction, replay |
| `api/room.ts` | The only server code: adds events to a room and returns the new ones |
| `src/ui/` | React. `hud.tsx`: frame around the map, `screens.tsx`: the five offices, `dialogs.tsx`: title and popups, `lobby.tsx`: rooms, `maps.ts`: map views and markers, `base.css`: Orthodrome's design tokens |
| `scripts/build_regions.py` | Makes the 75 regions from `data-raw/countries.json` (Python with shapely) |

## Multiplayer on Vercel

`npm run dev` keeps rooms in memory, so two browser windows are enough to try it. On Vercel, connect the Upstash database (the one of Orthodrome works, keys start with `tycoon:`) to this project under Storage. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Without them, solo play works and rooms answer with an error.

## Data

`public/data/world/` (167 MB, copied from Orthodrome) holds the 3D terrain, loaded per visible part. It is committed as ordinary files, as in Orthodrome; avoid changing it often, because Git keeps every version. It holds measurements (height, water, trees and so on), no photos. The game needs it.

Data: Natural Earth (borders, public domain) and for the terrain MODIS land cover (NASA GIBS) and Terrain Tiles on AWS (check their attribution list before release).
