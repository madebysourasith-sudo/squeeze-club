![Squeeze Club — Yuzu Pop!](previews/hero.png)

# Squeeze Club

Follow a chilled soda can from the kitchen to the dance floor in a scroll-driven Three.js product story. Spin the can, switch between Yuzu, Peach and Lime, play the vinyl at Pop Radio and build a custom six-pack.

[Download the standalone HTML](https://raw.githubusercontent.com/madebysourasith-sudo/squeeze-club/main/index.html) · [Watch the scroll demo](previews/scroll.mp4) · [View the hero artwork](previews/hero.png)

[Watch the rolling waves on desktop and mobile](previews/wave-buttons.mp4) · [Watch the mobile shopping flow](previews/liquid-buttons.mp4)

## Run it

Download or clone the repository and open `index.html` in a modern browser. The standalone file includes the scripts, fonts, artwork and animation data. The page supports reduced motion and a static fallback when WebGL 2 is unavailable. Sound starts with user interaction.

Squeeze Club is a concept brand. Prices and product details are illustrative. The demo cart stores selections locally and cannot submit orders or take payments.

## Under Pressure

[Try the live site](https://squeeze-club.aura.build/). Drag the can to see the 3D condensation follow its tilt. Shake the browser window on desktop to trigger the burst of foam. Hover over a liquid button to stir the water and release drops. When the pointer leaves, the last drops finish falling.

## Big Fizz

![A golden wave wraps around the Yuzu Pop can](previews/desktop-big-fizz.jpg)

[Watch the can open in slow motion](previews/opening.mp4) · [Watch the full Big Fizz sequence](previews/big-fizz.mp4)

The pull tab pivots on a short bridge beside the rivet. Its nose pushes the scored panel inward before the soda foams up through the opening. Scroll backward to see the sequence in reverse.

Blender FLIP supplies 33 liquid poses. Cycles captures light bouncing through the folds of the splash, including reflections of studio panels outside the camera frame. The browser projects two adjacent poses onto the live mesh, blending them in either scroll direction. Three.js handles the fruit, can, bubbles and dynamic refraction. Reflections of the studio are baked into the animation.

[Mobile view](previews/mobile-big-fizz.jpg) · [Before and after](previews/reflets.html) · [Blender Cycles scene](water/cycles/Big%20Fizz%20-%20Cycles.blend)

## Build

Use Node.js 22 and pnpm. The production WebP artwork and binary meshes are already in `assets/`. Blender is optional.

```sh
pnpm install --frozen-lockfile
pnpm build
node check-opening.mjs
node check-overflow.mjs
node water/flip/check.mjs
```

- `shell.html` and `style.css` define the page and responsive layout.
- `journey.js`, `cut.js` and `encore.js` choreograph the can, camera and finale.
- `water-lens.js` models the liquid in each control with a gentle travelling wave and damped ripples from taps. Hidden controls pause and reduced motion keeps the surface still. The moving slope steers the highlights and small bubbles rise to the surface. `liquid-buttons.js` maps pointer and keyboard input to the simulation and respects reduced motion. The cart offers one-step undo for adding or removing packs.
- `lid.js` builds the hinged lid and drives the pressure release, reflections and shadows.
- `crest.js`, `optics.js` and `splash.js` handle the liquid geometry and lighting.
- `water/flip/` and `water/cycles/` contain the Blender tooling. The large simulation cache stays outside the repository.
- `build.mjs` creates the self-contained `index.html` and the online script `squeeze.min.js`.

## Aura edition

`aura.html` contains the editable markup and CSS, including the Under Pressure intro. This edition requires internet access. It uses pinned GitHub assets and a jsDelivr script with a SHA-384 integrity check.

Run `node build-aura.mjs` to reproduce the current Aura file. The production bundle and the Three.js license also live on `codex/aura-runtime` so the script can be served within the CDN package size limit. After modifying the scene, rebuild, commit the results to `main`, then put the same `squeeze.min.js` on the runtime branch. Use that branch’s commit for the script and the commit containing the media for the assets. Run `node build-aura.mjs <assets-commit-sha> <script-commit-sha>` with the full commit hashes and import the resulting HTML into Aura.

## Credits

The hero illustration was generated with ImageGen using the Squeeze Club design as reference. Third-party notices are included for [Three.js](assets/three-LICENSE.txt), [Outfit](assets/outfit-LICENSE.txt) and [Bangers](assets/bangers-LICENSE.txt).
