<script lang="ts">
    import { onMount } from 'svelte';

    // Единая ширина 540 логических пикселей (как у сцены сверху!),
    // чтобы при скролле вниз в подземную мастерскую размер пикселя остался 1:1.
    const UG_W = 540;
    const UG_H = 220;

    let canvasEl: HTMLCanvasElement | null = null;

    function rgba32(hex: string, alpha = 255): number {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return ((alpha & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
    }

    const BAYER4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5]
    ];
    const bayer = (x: number, y: number) =>
        (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;

    onMount(() => {
        if (!canvasEl) return;
        const ctx = canvasEl.getContext('2d');
        if (!ctx) return;

        const buf = new Uint32Array(UG_W * UG_H);
        const setPx = (x: number, y: number, col: number) => {
            const ix = Math.round(x);
            const iy = Math.round(y);
            if (ix < 0 || ix >= UG_W || iy < 0 || iy >= UG_H) return;
            buf[iy * UG_W + ix] = col;
        };
        const fillRect = (x: number, y: number, w: number, h: number, col: number) => {
            for (let dy = 0; dy < h; dy++) {
                for (let dx = 0; dx < w; dx++) setPx(x + dx, y + dy, col);
            }
        };
        const drawGlow = (x0: number, y0: number, r: number, col: number, strength = 0.45) => {
            const r2 = r * r;
            for (let y = Math.floor(y0 - r); y <= Math.ceil(y0 + r); y++) {
                for (let x = Math.floor(x0 - r); x <= Math.ceil(x0 + r); x++) {
                    const d2 = (x - x0) * (x - x0) + (y - y0) * (y - y0);
                    if (d2 > r2) continue;
                    const f = (1 - Math.sqrt(d2) / r) * strength;
                    if (f > bayer(x, y)) setPx(x, y, col);
                }
            }
        };

        // Палитра перехода: снег -> промёрзшая земля -> тёплая каменная мастерская под землёй
        const C_SNOW_SHAD = rgba32('#77a2cb');
        const C_SNOW_DEEP = rgba32('#49709c');
        const C_SOIL_TOP = rgba32('#3b2822');
        const C_SOIL_DARK = rgba32('#221614');
        const C_STONE_0 = rgba32('#0d1220');
        const C_STONE_1 = rgba32('#141c30');
        const C_STONE_2 = rgba32('#1d2740');
        const C_STONE_HI = rgba32('#273556');
        const C_WOOD_0 = rgba32('#29160d');
        const C_WOOD_1 = rgba32('#4a2a19');
        const C_WOOD_2 = rgba32('#6b3f26');
        const C_ROOT_0 = rgba32('#321c12');
        const C_ROOT_1 = rgba32('#573320');
        const C_CRYSTAL_0 = rgba32('#0ea5e9');
        const C_CRYSTAL_1 = rgba32('#7dd3fc');
        const C_CRYSTAL_HI = rgba32('#e0f2fe');
        const C_OUTLINE = rgba32('#070b14');

        // 1. Каменная кладка подземного зала (y = 26..220)
        for (let y = 0; y < UG_H; y++) {
            for (let x = 0; x < UG_W; x++) {
                const row = Math.floor(y / 12);
                const brickOffset = (row % 2) * 14;
                const bx = (x + brickOffset) % 28;
                const by = y % 12;

                if (by === 0 || bx === 0) {
                    setPx(x, y, C_STONE_0);
                } else {
                    const hash = ((row * 37 + Math.floor((x + brickOffset) / 28) * 19) & 7);
                    let col = hash < 2 ? C_STONE_1 : hash < 6 ? C_STONE_2 : C_STONE_HI;
                    if (by === 1 && hash >= 4) col = C_STONE_HI;
                    if (by === 11) col = C_STONE_1;
                    setPx(x, y, col);
                }
            }
        }

        // 2. Плавный геологический срез сверху: край сугроба -> мёрзлая земля -> камень
        for (let x = 0; x < UG_W; x++) {
            const snowDepth = Math.round(7 + Math.sin(x * 0.04) * 2.5 + Math.cos(x * 0.11) * 1.5);
            const soilDepth = snowDepth + Math.round(14 + Math.sin(x * 0.032 + 1.2) * 4 + Math.cos(x * 0.09) * 2);

            for (let y = 0; y < soilDepth + 4; y++) {
                if (y < snowDepth) {
                    const col = y < snowDepth - 3
                        ? (bayer(x, y) < 0.35 ? C_SNOW_SHAD : C_SNOW_DEEP)
                        : C_SNOW_DEEP;
                    setPx(x, y, col);
                } else if (y < soilDepth) {
                    const t = (y - snowDepth) / Math.max(1, soilDepth - snowDepth);
                    const col = t > 0.65 || (t > 0.35 && bayer(x, y) < 0.5) ? C_SOIL_DARK : C_SOIL_TOP;
                    setPx(x, y, col);
                } else if (bayer(x, y) < 0.45) {
                    setPx(x, y, C_SOIL_DARK);
                }
            }
        }

        // 3. Корни большой ёлки, прорастающие сквозь потолок в центре (x = 270)
        const drawRoot = (startX: number, dirX: number, len: number, thick: number) => {
            for (let i = 0; i < len; i++) {
                const t = i / len;
                const rx = startX + dirX * i * 1.45 + Math.sin(t * 7) * 3;
                const ry = 8 + i * 0.62 + Math.cos(t * 5) * 1.5;
                const r = Math.max(1, Math.round(thick * (1 - t * 0.72)));
                fillRect(rx - r, ry - r, r * 2 + 1, r * 2 + 1, C_OUTLINE);
                fillRect(rx - r + 1, ry - r + 1, Math.max(1, r * 2 - 1), Math.max(1, r * 2 - 1), t < 0.5 ? C_ROOT_1 : C_ROOT_0);
            }
        };
        drawRoot(266, -1, 46, 4);
        drawRoot(274, 1, 46, 4);
        drawRoot(260, -0.55, 34, 3);
        drawRoot(280, 0.55, 34, 3);
        drawRoot(270, 0.08, 28, 3);

        // 4. Деревянные балки подземной мастерской (потолочная балка + боковые колонны)
        fillRect(0, 28, UG_W, 8, C_OUTLINE);
        fillRect(0, 29, UG_W, 2, C_WOOD_2);
        fillRect(0, 31, UG_W, 3, C_WOOD_1);
        fillRect(0, 34, UG_W, 1, C_WOOD_0);

        const pillars = [18, 92, 434, 508];
        for (const px of pillars) {
            fillRect(px - 1, 29, 14, UG_H - 29, C_OUTLINE);
            fillRect(px, 29, 3, UG_H - 29, C_WOOD_2);
            fillRect(px + 3, 29, 6, UG_H - 29, C_WOOD_1);
            fillRect(px + 9, 29, 3, UG_H - 29, C_WOOD_0);
            // Железные скобы
            fillRect(px, 37, 12, 2, rgba32('#334155'));
            fillRect(px, 118, 12, 2, rgba32('#334155'));
            fillRect(px, 198, 12, 2, rgba32('#334155'));
        }

        // 5. Ледяные сияющие кристаллы, растущие в каменных углах
        const drawCrystal = (cx: number, cy: number, h: number) => {
            drawGlow(cx, cy - h * 0.5, 14, rgba32('#134e78'), 0.4);
            for (let dy = 0; dy < h; dy++) {
                const half = Math.max(1, Math.round((1 - dy / h) * 3.5));
                for (let dx = -half; dx <= half; dx++) {
                    const col = dx === -half || dx === half ? C_OUTLINE : dx < 0 ? C_CRYSTAL_HI : dx === 0 ? C_CRYSTAL_1 : C_CRYSTAL_0;
                    setPx(cx + dx, cy - dy, col);
                }
            }
        };
        drawCrystal(48, 212, 16);
        drawCrystal(56, 214, 11);
        drawCrystal(482, 212, 15);
        drawCrystal(490, 214, 10);
        drawCrystal(130, 52, 8);
        drawCrystal(408, 50, 9);

        // 6. Настенные тёплые факелы / фонари на балках
        const torches = [
            { x: 24, y: 74 },
            { x: 98, y: 74 },
            { x: 440, y: 74 },
            { x: 514, y: 74 },
            { x: 24, y: 162 },
            { x: 514, y: 162 }
        ];
        for (const tc of torches) {
            drawGlow(tc.x, tc.y - 3, 24, rgba32('#b45309'), 0.42);
            drawGlow(tc.x, tc.y - 3, 13, rgba32('#f59e0b'), 0.45);
            // Кронштейн и чаша
            fillRect(tc.x - 2, tc.y, 5, 2, rgba32('#334155'));
            fillRect(tc.x - 1, tc.y + 2, 3, 5, rgba32('#1e293b'));
        }

        // 7. Провода подземной праздничной гирлянды вдоль потолочной балки
        const bulbs: Array<{ x: number; y: number; color: string; group: number }> = [];
        const bColors = ['#fde047', '#ef4444', '#38bdf8', '#4ade80'];
        let bIdx = 0;
        for (let span = 0; span < 9; span++) {
            const x0 = span * 60;
            const x1 = x0 + 60;
            for (let x = x0; x <= x1; x++) {
                const u = (x - x0) / 60;
                const gy = Math.round(35 + Math.sin(u * Math.PI) * 9);
                setPx(x, gy, C_OUTLINE);
                if (x > x0 + 8 && x < x1 - 8 && (x - x0) % 14 === 0) {
                    bulbs.push({
                        x,
                        y: gy + 1,
                        color: bColors[bIdx % bColors.length],
                        group: bIdx % 4
                    });
                    bIdx++;
                }
            }
        }

        const baseImg = ctx.createImageData(UG_W, UG_H);
        new Uint32Array(baseImg.data.buffer).set(buf);

        let tick = 0;
        const drawFrame = () => {
            ctx.putImageData(baseImg, 0, 0);
            const phase = tick % 4;

            // Мигание подземной гирлянды
            for (const b of bulbs) {
                const bright = (b.group + phase) % 2 === 0;
                ctx.fillStyle = bright ? '#ffffff' : b.color;
                ctx.fillRect(b.x, b.y, 1, 1);
                if (bright) {
                    ctx.fillStyle = b.color;
                    ctx.fillRect(b.x - 1, b.y, 1, 1);
                    ctx.fillRect(b.x + 1, b.y, 1, 1);
                    ctx.fillRect(b.x, b.y + 1, 1, 1);
                }
            }

            // Живые язычки пламени факелов
            for (let i = 0; i < torches.length; i++) {
                const tc = torches[i];
                const f = (phase + i) % 4;
                ctx.fillStyle = '#f97316';
                ctx.fillRect(tc.x - 2, tc.y - 3, 5, 3);
                ctx.fillStyle = '#facc15';
                ctx.fillRect(tc.x - 1, tc.y - 5 - (f % 2), 3, 4);
                ctx.fillStyle = '#fffbeb';
                ctx.fillRect(tc.x + (f === 1 ? -1 : f === 3 ? 1 : 0), tc.y - 4, 1, 2);
            }
        };

        drawFrame();
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reduced) return;

        let rafId = 0;
        let last = performance.now();
        let acc = 0;
        const loop = (now: number) => {
            acc += Math.min(0.25, (now - last) / 1000);
            last = now;
            if (acc >= 0.18) {
                tick++;
                drawFrame();
                acc = 0;
            }
            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    });
</script>

<div class="underground-brick-fill" aria-hidden="true"></div>
<canvas
    bind:this={canvasEl}
    width={UG_W}
    height={UG_H}
    class="underground-canvas"
    aria-hidden="true"
></canvas>

<style>
    .underground-brick-fill {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 0;
        background-color: #131b2e;
        background-image:
            linear-gradient(180deg, transparent 0%, rgba(7, 11, 20, 0.35) 100%),
            repeating-linear-gradient(
                0deg,
                #0d1220 0px,
                #0d1220 2px,
                transparent 2px,
                transparent 24px
            ),
            repeating-linear-gradient(
                90deg,
                #0d1220 0px,
                #0d1220 2px,
                transparent 2px,
                transparent 56px
            );
    }

    .underground-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center top;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
        pointer-events: none;
        z-index: 0;
    }

    @media (max-width: 760px) {
        .underground-canvas {
            height: 360px;
            bottom: auto;
            -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 76%, transparent 100%);
            mask-image: linear-gradient(180deg, #000 0%, #000 76%, transparent 100%);
        }
    }
</style>
