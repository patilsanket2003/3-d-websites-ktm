# KTM Bikeville — 3D Interactive Showroom Prototype

A one-page, scroll-driven 3D KTM motorcycle showroom built with **Next.js (App Router)**, **React**, **Three.js** with custom GLSL shaders, **GSAP ScrollTrigger**, **Lenis** smooth scroll, variable-width **Saira** typography, and plain CSS.

## Sections
1. **Preloader & Floating Pill Header** — Auto-hiding glass pill navigation, sliding active pill, scroll progress bar, and quick-jump Bikes menu.
2. **Hero Walk-In (`#home`)** — Scroll-scrubbed Three.js night walk-in past glowing gantries into the KTM showroom.
3. **3D Line-Up & Configurator (`#systems`)** — Five KTM models (`RC 390`, `390 Enduro R`, `350 EXC-F`, `1390 Super Duke R`, `1290 Super Adventure S`) rendered with depth/normal-mapped `.webp` cutouts, custom GLSL lighting (`Studio`, `Sunset`, `Night`), 4 live paint finishes, and drag-to-inspect parallax.
4. **Riders Gallery (`#lab`)** — 80-metre S-curve 3D corridor with four themed rooms (`Dirt`, `Track`, `Street`, `Trust`) and Gaussian-smoothed camera walk.
5. **Offers Band & Leaning Garage Doors (`#capabilities`)** — Scroll-velocity ticker above five `-6°` leaning category doors.
6. **Engineering Teardown (`#architecture`)** — Scroll-scrubbed 3D exploded motorcycle assembly with HUD part callouts.
7. **Rider Blogs Wheel (`#reels`)** — Draggable 3D reel wheel with fullscreen viewer dialog.
8. **Trade Split, Wheelie Footer & Garage Cart (`#trade`, `#contact`)** — Interactive RC 390 arrival and `14°` wheelie on CTA hover.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.
