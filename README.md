# Aquarelle

A self-contained browser watercolor painting studio and coloring book built with HTML, CSS, JavaScript, HTML5 Canvas, and WebGL2 ping-pong shaders (with a Canvas 2D CPU fallback).

## Features
- **Subtractive Pigment Mixing**: 4-band Kubelka–Munk (`K`/`S`) optical pigment model across 14 named artist pigments (*Ultramarine, Cobalt Blue, Phthalo Blue, Cerulean, Alizarin Crimson, Cadmium Red, Quinacridone Rose, Cadmium Yellow, Lemon Yellow, Yellow Ochre, Burnt Sienna, Burnt Umber, Sap Green, Payne's Grey*), a ceramic mixing well with drop ratios and dilution, plus a free color picker with spectral RGB uplift.
- **Two-Layer Transparent Glazing**: Wet and dry pigment layers combine optically over cotton-rag paper reflectance without white paint, shifting hues naturally where strokes overlap.
- **Watercolor Fluid & Paper Physics**: Dynamic wetness map for wet-on-wet bleeding vs. crisp wet-on-dry edges, coffee-ring edge darkening, water-drop blooms (cauliflowers), granulation into paper valleys, wet-to-dry color lightening, and procedural **Hot-Press**, **Cold-Press**, and **Rough** paper textures.
- **Brushes & Studio Tools**: Round, Flat Wash, Large Mop, Fan, Rigger, Dry Brush, Splatter, Water Brush, Lift/Eraser, Salt, Masking Fluid (with Peel Mask), and Finger/Smudge — with stylus pressure, coalesced pointer input, 50%–600% detail zoom, anchored two-finger pinch-zoom/pan, undo/redo, instant dry, and PNG export.
- **Sheets, Page Sizes & Coloring Book**: Choose a **Blank Sheet** or 11 waterproof-ink coloring book illustrations (*Fairytale Castle, Cute Unicorn, Ribbon Bows, Teacup Kitty, Sleeping Fox, Wildflowers, Cottage Toadstools, Swallowtail Garden, Hot Air Balloon, Coastal Lighthouse, Sailboat at Sea*) across **Landscape (4:3)**, **Portrait (3:4)**, **Square (1:1)**, **Panorama (16:9)**, and **Postcard (3:2)** sizes.
- **Normal & Cute Modes**: Opens in clean white **Normal** gallery mode by default, with a **Normal / Cute ✦** toggle featuring a watercolor ripple transition, pinkish sparkles, fluttering butterflies, ribbon bows, brush-switch sparkle bursts, and **Ribbon Bows** & **Butterflies** stamp brushes.
- **Local Persistence**: Auto-saves drafts, mixing-well recipes, and a **Your Saved Drawings** gallery locally using `localStorage` and gzipped `IndexedDB` Kubelka–Munk layer buffers (with a `localStorage` image fallback).
- **Responsive & Low-End Friendly**: Screen-size-driven layout from phones to wide desktops (2-color swipeable tray on small screens, persistent page/grain bar) plus automatic simulation scaling and sRGB lookup-table optimization on constrained hardware.

## Project Structure
- `index.html` — Single-page gallery home, animated loading screen, and studio workspace
- `styles.css` — Gallery styling, Normal/Cute themes, animations, and screen-size responsive rules
- `src/pigments.js` — 4-band Kubelka–Munk spectra, mixing well math, and RGB uplift
- `src/paper.js` — Seamless procedural paper texture generator and page size presets
- `src/templates.js` — Vector coloring-book illustrations
- `src/storage.js` — `localStorage` + `IndexedDB` draft, mixing-well, and gallery persistence
- `src/simulation.js` — WebGL2 ping-pong framebuffer fluid & pigment simulation
- `src/fallback2d.js` — Canvas 2D fallback engine with precomputed sRGB LUT
- `src/brushes.js` — Brush definitions and pressure-sensitive stroke controller
- `src/ui.js` — Toolbar, gallery, properties drawer, theme transitions, and mixing tray UI
- `src/main.js` — Studio initialization, pointer/pinch/keyboard input, auto-save, and render loop

## Running Locally & Deployment
Open `index.html` directly or serve the directory over HTTP:

```sh
python3 -m http.server 8000
```

Static zero-build site (`index.html` at root) — ready to deploy directly on Vercel.
