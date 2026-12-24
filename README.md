# Temple of Light

The Stained Glass Atelier · Brussels, 1905

[Enter the atelier](https://olgaiv39.github.io/advent-of-slop-21-temple-of-light/) · [Advent of AI Slop, Day 21](https://advent-of-slop.quesma.com/day/21/)

Edit three original Art Nouveau windows, each built from individual SVG pieces. A Canvas 2D floor projection uses the current window’s geometry, colour and transmission. Its perspective, direction, diffusion and intensity shift with the daylight control. The light is an artistic approximation using an uncalibrated room and sun path.

## Controls

- Select a glass fragment directly, or use the arrow keys while the artwork has focus. Choose a sample or a custom colour, material and transparency. The eyedropper samples another piece into the current brush.
- Use the zoom buttons, Ctrl or Command plus wheel, or pinch on a touch screen. Drag a zoomed scene to pan.
- Undo, redo, restore the original or begin with clear glass. Edits and artwork labels save locally per design.
- Watch a daylight cycle in Exhibition. Use Save & export to download a 2800-pixel-wide PNG of the window or a 3000-pixel-wide framed print.

## References and credits

The original illustrated room takes cues from [Victor Horta’s Brussels town houses](https://whc.unesco.org/en/list/1005). Material and botanical studies draw on [the Metropolitan Museum of Art’s Tiffany essay](https://www.metmuseum.org/essays/louis-comfort-tiffany-1848-1933) and [the Morse Museum’s glassmaking notes](https://morsemuseum.org/on-exhibit/secrets-of-tiffany-glassmaking). The room is fictional. Its original WebP illustration was created with OpenAI image generation. Every glass contour and material texture was built in code for this project.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

TypeScript, Vite, SVG, Canvas 2D and localStorage with no runtime dependencies. The Playwright regression script in `tests/browser.cjs` uses Playwright installed in a separate tooling directory. Set `NODE_PATH` to that directory’s `node_modules` and `PLAY_URL` to the running build. Set `CAPTURE=1` to capture screenshots and create the social preview.

## How it was made

Codex (GPT-6) researched, wrote and implemented the project. OpenAI image generation created the atelier illustration. The image model version and token totals were unavailable.

## Docker

Run `docker compose up --build` to serve the production build locally. See the [Docker guide](docs/docker.md) for the port, development and validation commands.
