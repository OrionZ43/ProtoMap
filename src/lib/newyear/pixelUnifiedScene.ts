/**
 * Единая 16-bit Pixel-Art сцена новогодней площади с большой ёлкой (540x270).
 *
 * ВСЁ на странице — небо, северное сияние, луна, горы, лес, домики с дымом,
 * заборчики с гирляндами, фонари, снеговик, санки, большая 11-ярусная ёлка,
 * подарки, фонарик, игрушки сообщества и снегопад — рисуется в ОДНОЙ единой
 * целочисленной пиксельной сетке (0 микселей / единый размер пикселя везде!).
 *
 * Формат 2:1 (540x270) идеально заполняет и 16:9, и 16:10, и широкие экраны
 * без обрезки макушки или подножия ёлки: центр ёлки на cx = 270.
 */

export const SCENE_W = 540;
export const SCENE_H = 270;

// Проекция координат игрушек из treeGeometry.ts (x: 0..100, y: 0..100)
// на большую ель в центре сцены (cx = 270, крона y = 30..232, half = 5..92)
export const TREE_CENTER_X = 270;
export const TREE_MAP_SPAN_X = 236; // x=50±36 → dx=±85px (внутри нижних лап ±92px)
export const TREE_MAP_Y0 = 20;
export const TREE_MAP_H = 250; // y=14 → 55px, y=82 → 225px

export function ornPctToSceneGrid(pctX: number, pctY: number): { gx: number; gy: number } {
    return {
        gx: Math.round(TREE_CENTER_X + ((pctX - 50) / 100) * TREE_MAP_SPAN_X),
        gy: Math.round(TREE_MAP_Y0 + (pctY / 100) * TREE_MAP_H)
    };
}

export function sceneGridToOrnPct(px: number, py: number): { x: number; y: number } {
    return {
        x: 50 + ((px - TREE_CENTER_X) / TREE_MAP_SPAN_X) * 100,
        y: ((py - TREE_MAP_Y0) / TREE_MAP_H) * 100
    };
}

export interface SceneStar {
    x: number;
    y: number;
    cross: boolean;
    phase: number;
    color: string;
}

export interface SceneBulb {
    x: number;
    y: number;
    color: string;
    glow: string;
    group: number;
}

export interface SceneSnowflake {
    x: number;
    y: number;
    speed: number;
    drift: number;
    bright: boolean;
    foreground: boolean;
}

export interface SceneFirework {
    cx: number;
    cy: number;
    color: string;
    highlight: string;
    cycleLen: number;
    offset: number;
}

export interface UnifiedPixelSceneData {
    basePixels: Uint32Array;
    stars: SceneStar[];
    fenceBulbs: SceneBulb[];
    treeBulbs: SceneBulb[];
    starSparkles: Array<{ x: number; y: number; group: number }>;
    chimneys: Array<{ x: number; y: number }>;
    lampHeads: Array<{ x: number; y: number }>;
    cabinWindows: Array<{ x: number; y: number; w: number; h: number }>;
    snowLanternFlame: { x: number; y: number };
    snowmanScarfTip: { x: number; y: number };
    fireworks: SceneFirework[];
    snowflakes: SceneSnowflake[];
}

function createRng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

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

function bayer(x: number, y: number): number {
    return (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;
}

export function buildUnifiedPixelScene(): UnifiedPixelSceneData {
    const buf = new Uint32Array(SCENE_W * SCENE_H);
    const rng = createRng(202707);
    const cx = TREE_CENTER_X;

    const setPx = (x: number, y: number, col: number) => {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix < 0 || ix >= SCENE_W || iy < 0 || iy >= SCENE_H) return;
        buf[iy * SCENE_W + ix] = col;
    };

    const fillRect = (x: number, y: number, w: number, h: number, col: number) => {
        for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
                setPx(x + dx, y + dy, col);
            }
        }
    };

    const drawCircleDither = (
        x0: number,
        y0: number,
        radius: number,
        col: number,
        strength = 0.6
    ) => {
        const r2 = radius * radius;
        for (let y = Math.floor(y0 - radius); y <= Math.ceil(y0 + radius); y++) {
            for (let x = Math.floor(x0 - radius); x <= Math.ceil(x0 + radius); x++) {
                const d2 = (x - x0) * (x - x0) + (y - y0) * (y - y0);
                if (d2 > r2) continue;
                const falloff = (1 - Math.sqrt(d2) / radius) * strength;
                if (falloff > bayer(x, y)) {
                    setPx(x, y, col);
                }
            }
        }
    };

    // ── 1. Глубокое зимнее ночное небо с 4x4 Bayer-дизерингом ──
    const skyColors = [
        rgba32('#050a18'),
        rgba32('#09142b'),
        rgba32('#102142'),
        rgba32('#183058'),
        rgba32('#21406c')
    ];
    for (let y = 0; y < 216; y++) {
        const t = (y / 214) * (skyColors.length - 1);
        const idx = Math.min(skyColors.length - 2, Math.floor(t));
        const frac = t - idx;
        for (let x = 0; x < SCENE_W; x++) {
            setPx(x, y, frac > bayer(x, y) ? skyColors[idx + 1] : skyColors[idx]);
        }
    }

    // ── 2. Полумесяц в правом верхнем небе ──
    const moonX = 446;
    const moonY = 44;
    drawCircleDither(moonX, moonY, 24, rgba32('#23446f'), 0.42);
    drawCircleDither(moonX, moonY, 15, rgba32('#3b6594'), 0.5);
    const C_MOON_HI = rgba32('#fef7d4');
    const C_MOON_MID = rgba32('#e9d999');
    const C_MOON_CUT = rgba32('#09142b');
    for (let dy = -10; dy <= 10; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
            if (dx * dx + dy * dy <= 95) {
                const cut = (dx - 5) * (dx - 5) + (dy + 3) * (dy + 3) <= 72;
                if (!cut) {
                    setPx(moonX + dx, moonY + dy, dx < -1 ? C_MOON_HI : C_MOON_MID);
                } else {
                    setPx(moonX + dx, moonY + dy, C_MOON_CUT);
                }
            }
        }
    }

    // ── 3. Далёкие заснеженные горы ──
    const C_MTN_DARK = rgba32('#10213d');
    const C_MTN_MID = rgba32('#193156');
    const C_MTN_SNOW = rgba32('#618bb8');
    const C_MTN_SNOW_HI = rgba32('#94bde2');

    const mountainHeight = (x: number): number => {
        const p1 = Math.sin(x * 0.019 + 0.6) * 20 + Math.sin(x * 0.044) * 11;
        const p2 = Math.cos(x * 0.013 + 1.5) * 16;
        return Math.round(166 - Math.abs(p1) - Math.max(0, p2));
    };

    for (let x = 0; x < SCENE_W; x++) {
        const topY = mountainHeight(x);
        const slopeRight = mountainHeight(Math.min(SCENE_W - 1, x + 2)) - topY;
        for (let y = topY; y < 218; y++) {
            const depth = y - topY;
            if (depth < 7 && slopeRight > 0) {
                setPx(x, y, depth < 3 ? C_MTN_SNOW_HI : C_MTN_SNOW);
            } else if (depth < 4 && bayer(x, y) < 0.5) {
                setPx(x, y, C_MTN_SNOW);
            } else if (slopeRight > 0) {
                setPx(x, y, depth < 18 || bayer(x, y) < 0.45 ? C_MTN_MID : C_MTN_DARK);
            } else {
                setPx(x, y, C_MTN_DARK);
            }
        }
    }

    // ── 4. Заснеженный еловый лес по бокам поляны ──
    const C_BG_PINE_OUT = rgba32('#07131e');
    const C_BG_PINE_DARK = rgba32('#0d2231');
    const C_BG_PINE_MID = rgba32('#173949');
    const C_BG_PINE_SNOW = rgba32('#8eb7db');
    const C_BG_PINE_SNOW_HI = rgba32('#c8e3f8');

    const drawBgPine = (tx: number, baseY: number, h: number) => {
        const tiers = Math.max(3, Math.floor(h / 9));
        for (let i = 0; i < tiers; i++) {
            const tTop = Math.round(baseY - h + (i / tiers) * (h * 0.78));
            const tBot = Math.round(tTop + (h / tiers) * 1.48);
            const maxHalf = Math.round(3 + ((i + 1) / tiers) * (h * 0.34));
            for (let y = tTop; y <= tBot; y++) {
                const frac = (y - tTop) / Math.max(1, tBot - tTop);
                const half = Math.max(1, Math.round(frac * maxHalf));
                for (let x = tx - half; x <= tx + half; x++) {
                    const distEdge = half - Math.abs(x - tx);
                    if (x === tx - half || x === tx + half) {
                        setPx(x, y, C_BG_PINE_OUT);
                    } else if (i === 0 && frac < 0.72) {
                        // Снежная шапка на верхушке ели
                        setPx(x, y, x >= tx ? C_BG_PINE_SNOW_HI : C_BG_PINE_SNOW);
                    } else if (i === 1 && frac < 0.32 && distEdge <= 2) {
                        // Лёгкий иней на самом верхнем плече второго яруса
                        setPx(x, y, x >= tx ? C_BG_PINE_SNOW_HI : C_BG_PINE_SNOW);
                    } else if (i > 0 && frac > 0.25 && frac < 0.75 && distEdge === 1 && x > tx) {
                        // Тонкая снежная кромка по внешнему правому склону ветки (со стороны луны)
                        setPx(x, y, C_BG_PINE_SNOW);
                    } else {
                        setPx(x, y, x > tx - 1 ? C_BG_PINE_MID : C_BG_PINE_DARK);
                    }
                }
            }
        }
    };

    const bgTrees: Array<[number, number, number]> = [
        [14, 214, 52], [34, 212, 42], [54, 215, 58], [76, 212, 46], [98, 214, 50],
        [118, 213, 40], [138, 214, 46], [158, 212, 34], [176, 212, 26],
        [364, 212, 26], [382, 212, 34], [402, 214, 46], [422, 213, 40], [442, 214, 50],
        [464, 212, 46], [486, 215, 58], [506, 212, 42], [526, 214, 52]
    ];
    for (const [tx, ty, th] of bgTrees) {
        drawBgPine(tx, ty, th);
    }

    // ── 5. Заснеженная праздничная площадь внизу (y = 208..270) ──
    const C_SNOW_HI = rgba32('#dceeff');
    const C_SNOW_MID = rgba32('#adcfe9');
    const C_SNOW_SHAD = rgba32('#77a2cb');
    const C_SNOW_DEEP = rgba32('#49709c');

    for (let y = 204; y < SCENE_H; y++) {
        for (let x = 0; x < SCENE_W; x++) {
            const horizonY = 210 + Math.round(Math.sin(x * 0.022) * 3 + Math.cos(x * 0.055) * 1.5);
            if (y < horizonY) continue;

            const dy = (y - horizonY) / (SCENE_H - horizonY);
            const ridge = Math.sin(x * 0.036 + y * 0.09) * 0.14;
            const centerClear = Math.exp(-Math.pow((x - cx) / 118, 2)) * 0.22;
            const light = Math.max(0, Math.min(1, 0.84 - dy * 0.44 + ridge + centerClear));

            let col: number;
            if (light > 0.72) {
                col = (light - 0.72) / 0.28 > bayer(x, y) ? C_SNOW_HI : C_SNOW_MID;
            } else if (light > 0.42) {
                col = (light - 0.42) / 0.30 > bayer(x, y) ? C_SNOW_MID : C_SNOW_SHAD;
            } else {
                col = light / 0.42 > bayer(x, y) ? C_SNOW_SHAD : C_SNOW_DEEP;
            }
            setPx(x, y, col);
        }
    }

    // ── 6. Два уютных деревянных домика слева и справа от поляны ──
    const chimneys: Array<{ x: number; y: number }> = [];
    const cabinWindows: Array<{ x: number; y: number; w: number; h: number }> = [];
    const C_OUTLINE = rgba32('#09111c');

    const drawCabin = (leftX: number, baseY: number, flipChimney: boolean) => {
        const w = 54;
        const wallH = 24;
        const wallTop = baseY - wallH;

        const C_LOG_HI = rgba32('#7a4b30');
        const C_LOG_MID = rgba32('#5c3621');
        const C_LOG_DARK = rgba32('#3b2013');
        const C_ROOF_SHAD = rgba32('#6b95be');
        const C_ROOF_MID = rgba32('#b4d6f0');
        const C_ROOF_HI = rgba32('#eaf6ff');
        const C_BRICK = rgba32('#843434');
        const C_BRICK_DARK = rgba32('#521d1d');
        const C_WIN_GLOW = rgba32('#fbbf24');
        const C_WIN_CORE = rgba32('#fef08a');
        const C_DOOR = rgba32('#472716');

        // Кирпичная труба
        const chimX = flipChimney ? leftX + 37 : leftX + 10;
        const chimTop = wallTop - 24;
        fillRect(chimX - 1, chimTop - 1, 9, 17, C_OUTLINE);
        fillRect(chimX, chimTop, 7, 16, C_BRICK);
        fillRect(chimX + 4, chimTop, 3, 16, C_BRICK_DARK);
        fillRect(chimX - 1, chimTop, 9, 2, C_ROOF_HI);
        chimneys.push({ x: chimX + 3, y: chimTop - 1 });

        // Бревенчатая стена
        fillRect(leftX - 1, wallTop, w + 2, wallH + 1, C_OUTLINE);
        for (let y = 0; y < wallH; y++) {
            const logRow = y % 4;
            const col = logRow === 0 ? C_LOG_HI : logRow <= 2 ? C_LOG_MID : C_LOG_DARK;
            fillRect(leftX, wallTop + y, w, 1, col);
        }
        fillRect(leftX, wallTop, w, 2, C_LOG_DARK);

        // Дверь с рождественским венком
        const doorX = flipChimney ? leftX + 9 : leftX + 34;
        fillRect(doorX - 1, baseY - 16, 12, 16, C_OUTLINE);
        fillRect(doorX, baseY - 15, 10, 15, C_DOOR);
        setPx(doorX + 8, baseY - 8, C_WIN_GLOW);
        fillRect(doorX + 3, baseY - 12, 4, 4, rgba32('#1e7a46'));
        setPx(doorX + 4, baseY - 11, rgba32('#ef4444'));
        setPx(doorX + 5, baseY - 10, rgba32('#fde047'));

        // Два светящихся окна с переплётом
        const winXs = flipChimney ? [leftX + 25, leftX + 39] : [leftX + 6, leftX + 20];
        for (const wx of winXs) {
            const wy = wallTop + 6;
            fillRect(wx - 1, wy - 1, 10, 10, C_OUTLINE);
            fillRect(wx, wy, 8, 8, C_WIN_GLOW);
            fillRect(wx + 1, wy + 1, 6, 6, C_WIN_CORE);
            fillRect(wx + 3, wy, 2, 8, C_LOG_DARK);
            fillRect(wx, wy + 4, 8, 1, C_LOG_DARK);
            fillRect(wx - 1, wy + 8, 10, 2, C_ROOF_HI);
            cabinWindows.push({ x: wx, y: wy, w: 8, h: 8 });
            drawCircleDither(wx + 4, baseY + 4, 12, rgba32('#d69e2e'), 0.34);
        }

        // Двускатная заснеженная крыша
        const peakX = leftX + Math.floor(w / 2);
        const roofH = 19;
        for (let row = 0; row <= roofH; row++) {
            const half = Math.round((row / roofH) * (w / 2 + 5));
            const ry = wallTop - roofH + row;
            for (let x = peakX - half; x <= peakX + half; x++) {
                if (x === peakX - half || x === peakX + half || row === 0) {
                    setPx(x, ry, C_OUTLINE);
                } else if (row <= 5) {
                    setPx(x, ry, C_ROOF_HI);
                } else if (row <= 14) {
                    setPx(x, ry, x < peakX ? C_ROOF_HI : C_ROOF_MID);
                } else {
                    setPx(x, ry, bayer(x, ry) < 0.5 ? C_ROOF_MID : C_ROOF_SHAD);
                }
            }
        }
        // Тёплое чердачное окошко
        fillRect(peakX - 3, wallTop - 10, 7, 7, C_OUTLINE);
        fillRect(peakX - 2, wallTop - 9, 5, 5, C_WIN_GLOW);
        fillRect(peakX - 1, wallTop - 8, 3, 3, C_WIN_CORE);

        // Сугробик у фундамента
        for (let dx = -3; dx <= w + 3; dx++) {
            const hDrift = Math.round(2 + Math.sin(dx * 0.22) * 1.4);
            for (let dy = 0; dy < hDrift; dy++) {
                setPx(leftX + dx, baseY - dy + 2, dy === 0 ? C_SNOW_HI : C_SNOW_MID);
            }
        }
    };

    drawCabin(44, 232, false);
    drawCabin(442, 232, true);

    // ── 7. Деревянный забор с мигающей гирляндой по обе стороны площади ──
    const fenceBulbs: SceneBulb[] = [];
    const fencePal = [
        { color: '#fff4a8', glow: '#f59e0b' },
        { color: '#ff8da1', glow: '#ef4444' },
        { color: '#aef6ff', glow: '#38bdf8' },
        { color: '#b3ffcf', glow: '#4ade80' }
    ];
    const C_WOOD = rgba32('#5a3a24');
    const C_WOOD_HI = rgba32('#7a5133');

    const drawFence = (x0: number, x1: number, baseY: number) => {
        fillRect(x0, baseY - 8, x1 - x0, 2, C_WOOD);
        fillRect(x0, baseY - 3, x1 - x0, 2, C_WOOD);
        let bIdx = 0;
        for (let x = x0; x <= x1; x += 12) {
            fillRect(x - 1, baseY - 12, 5, 13, C_OUTLINE);
            fillRect(x, baseY - 11, 3, 12, C_WOOD);
            setPx(x, baseY - 11, C_WOOD_HI);
            fillRect(x, baseY - 12, 3, 1, C_SNOW_HI);

            if (x + 12 <= x1) {
                for (let dx = 2; dx < 12; dx++) {
                    const sag = Math.round(Math.sin((dx / 12) * Math.PI) * 3.2);
                    const gy = baseY - 8 + sag;
                    setPx(x + dx, gy, C_OUTLINE);
                    if (dx === 4 || dx === 8) {
                        const bx = x + dx;
                        // Не добавляем лампочки за силуэтом снеговика (smX = 122 ± 9), чтобы не просвечивали!
                        if (bx >= 112 && bx <= 132) continue;
                        const pal = fencePal[bIdx % fencePal.length];
                        fenceBulbs.push({
                            x: bx,
                            y: gy + 1,
                            color: pal.color,
                            glow: pal.glow,
                            group: bIdx % 4
                        });
                        bIdx++;
                    }
                }
            }
        }
    };

    drawFence(104, 174, 228);
    drawFence(366, 436, 228);

    // ── 8. Два уличных пиксельных фонаря с тёплым светом ──
    const lampHeads: Array<{ x: number; y: number }> = [];
    const C_IRON = rgba32('#1a2436');
    const C_IRON_HI = rgba32('#475c80');

    const drawLamppost = (lx: number, baseY: number) => {
        const headY = baseY - 40;
        drawCircleDither(lx, headY + 3, 19, rgba32('#d99b26'), 0.36);
        drawCircleDither(lx, baseY + 3, 18, rgba32('#c98e24'), 0.3);

        fillRect(lx - 3, baseY - 3, 7, 4, C_IRON);
        fillRect(lx - 2, baseY - 6, 5, 3, C_IRON);
        fillRect(lx - 1, headY + 8, 2, baseY - headY - 13, C_IRON);
        setPx(lx - 1, headY + 9, C_IRON_HI);
        setPx(lx + 1, headY + 9, C_IRON_HI);

        fillRect(lx - 3, headY, 7, 8, C_IRON);
        fillRect(lx - 2, headY + 1, 5, 6, rgba32('#f59e0b'));
        fillRect(lx - 1, headY + 2, 3, 4, rgba32('#fef08a'));
        fillRect(lx - 4, headY - 1, 9, 1, C_IRON);
        fillRect(lx - 3, headY - 2, 7, 1, C_SNOW_HI);
        setPx(lx, headY - 3, C_IRON);

        lampHeads.push({ x: lx, y: headY + 3 });
    };

    drawLamppost(148, 240);
    drawLamppost(392, 240);

    // ── 9. Уютный пиксельный снеговик слева (x = 122, baseY = 248) ──
    const smX = 122;
    const smY = 248;
    const C_SCARF = rgba32('#dc2626');
    const C_SCARF_HI = rgba32('#f87171');
    const C_HAT = rgba32('#1e2433');

    fillRect(smX - 7, smY, 15, 2, C_SNOW_SHAD);
    const drawSnowball = (bx: number, by: number, r: number) => {
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                const d2 = dx * dx + dy * dy;
                if (d2 <= r * r + 1) {
                    const edge = d2 > (r - 1) * (r - 1) + 1;
                    setPx(bx + dx, by + dy, edge ? C_OUTLINE : dx < 0 ? C_SNOW_HI : C_SNOW_MID);
                }
            }
        }
    };
    drawSnowball(smX, smY - 5, 6);
    drawSnowball(smX, smY - 14, 4);
    setPx(smX, smY - 15, C_OUTLINE);
    setPx(smX, smY - 12, C_OUTLINE);
    // Ручки-веточки
    for (let i = 0; i < 4; i++) {
        setPx(smX - 5 - i, smY - 14 - i, C_WOOD);
        setPx(smX + 5 + i, smY - 14 - i, C_WOOD);
    }
    // Красный шарф
    fillRect(smX - 4, smY - 18, 9, 2, C_SCARF);
    fillRect(smX - 3, smY - 18, 5, 1, C_SCARF_HI);
    drawSnowball(smX, smY - 22, 3);
    setPx(smX - 1, smY - 23, C_OUTLINE);
    setPx(smX + 1, smY - 23, C_OUTLINE);
    // Морковка-нос
    setPx(smX + 1, smY - 22, rgba32('#f97316'));
    setPx(smX + 2, smY - 22, rgba32('#fb923c'));
    setPx(smX + 3, smY - 22, rgba32('#fdba74'));
    // Цилиндр
    fillRect(smX - 4, smY - 26, 9, 1, C_HAT);
    fillRect(smX - 3, smY - 31, 7, 5, C_HAT);
    fillRect(smX - 3, smY - 27, 7, 1, C_SCARF);

    // ── 10. Деревянные санки с подарками справа (x = 408, baseY = 250) ──
    const slX = 406;
    const slY = 250;
    fillRect(slX - 2, slY, 24, 2, C_SNOW_SHAD);
    fillRect(slX, slY - 1, 20, 1, C_IRON_HI);
    setPx(slX - 1, slY - 2, C_IRON_HI);
    setPx(slX - 2, slY - 3, C_IRON_HI);
    setPx(slX - 2, slY - 4, C_IRON_HI);
    fillRect(slX + 4, slY - 3, 2, 2, C_WOOD);
    fillRect(slX + 15, slY - 3, 2, 2, C_WOOD);
    fillRect(slX + 1, slY - 4, 19, 2, C_WOOD_HI);
    // Подарок на санках
    fillRect(slX + 5, slY - 13, 11, 9, C_OUTLINE);
    fillRect(slX + 6, slY - 12, 9, 7, rgba32('#2563eb'));
    fillRect(slX + 10, slY - 12, 1, 7, rgba32('#fde047'));
    fillRect(slX + 6, slY - 9, 9, 1, rgba32('#fde047'));
    setPx(slX + 9, slY - 14, rgba32('#fde047'));
    setPx(slX + 11, slY - 14, rgba32('#fde047'));

    // ── 11. БОЛЬШАЯ ГЛАВНАЯ 11-ЯРУСНАЯ 16-BIT НОВОГОДНЯЯ ЁЛКА В ЦЕНТРЕ (cx = 270) ──
    //     Высота кроны: y = 30..232 (202px!), ширина основания: ~184px (x = 178..362)!
    const C_PINE_0 = rgba32('#0d202e');
    const C_PINE_1 = rgba32('#14383b');
    const C_PINE_2 = rgba32('#1e5948');
    const C_PINE_3 = rgba32('#2f8056');
    const C_PINE_4 = rgba32('#58b066');
    const C_WOOD_0 = rgba32('#24120e');
    const C_WOOD_1 = rgba32('#472419');
    const C_WOOD_2 = rgba32('#6e3b25');

    // Тень под большой ёлкой на снегу
    for (let y = 228; y <= 258; y++) {
        for (let x = cx - 98; x <= cx + 98; x++) {
            const d = ((x - cx) / 92) ** 2 + ((y - 244) / 14) ** 2;
            if (d >= 1) continue;
            if (d < 0.55) {
                setPx(x, y, C_SNOW_DEEP);
            } else if (bayer(x, y) < (1 - d) * 2.1) {
                setPx(x, y, C_SNOW_SHAD);
            }
        }
    }

    // Тёплый отблеск от напольного фонарика слева от ёлки (x = 186, y = 244)
    const snowLanternX = 186;
    const snowLanternY = 232;
    drawCircleDither(snowLanternX, snowLanternY + 12, 22, rgba32('#d6a856'), 0.45);
    drawCircleDither(snowLanternX, snowLanternY + 12, 11, rgba32('#f7e3a8'), 0.6);

    // Мощный ствол ели
    for (let y = 216; y <= 245; y++) {
        const half = y > 238 ? 11 : 9;
        for (let x = cx - half; x <= cx + half; x++) {
            if (x === cx - half || x === cx + half) {
                setPx(x, y, C_OUTLINE);
            } else if (x < cx - 3) {
                setPx(x, y, C_WOOD_0);
            } else if (x < cx + 3) {
                setPx(x, y, (x + y) % 5 === 0 ? C_WOOD_2 : C_WOOD_1);
            } else {
                setPx(x, y, C_WOOD_0);
            }
        }
    }

    // 11 пушистых ступенчатых ярусов ели
    const tierCount = 11;
    const pineMask = new Uint8Array(SCENE_W * SCENE_H);

    for (let tier = tierCount - 1; tier >= 0; tier--) {
        const pTop = tier / tierCount;
        const pBot = (tier + 1) / tierCount;
        const yTop = Math.round(31 + Math.pow(pTop, 0.94) * 180);
        const yBot = Math.round(45 + Math.pow(pBot, 0.94) * 187);
        const halfBot = Math.round(11 + Math.pow(pBot, 0.91) * 81); // до ±92px!
        const halfTop = Math.round(tier === 0 ? 1 : Math.max(4, halfBot * 0.34));
        const boughCount = 3 + Math.round(pBot * 7);

        for (let y = yTop; y <= yBot + 6; y++) {
            const fracY = Math.max(0, Math.min(1, (y - yTop) / Math.max(1, yBot - yTop)));
            const baseHalf = halfTop + (halfBot - halfTop) * Math.pow(fracY, 0.85);

            for (let x = Math.floor(cx - baseHalf - 4); x <= Math.ceil(cx + baseHalf + 4); x++) {
                const dx = x - cx;
                const absDx = Math.abs(dx);
                const normX = absDx / Math.max(1, baseHalf);
                if (normX > 1.07) continue;

                const wave = Math.cos(normX * Math.PI * boughCount);
                const sag = Math.round(wave * (1.8 + pBot * 2.8) + normX * normX * (2.6 + pBot * 2.4));
                const localBottom = yBot + sag;
                if (y > localBottom) continue;

                const edgeJitter = ((Math.sin(y * 1.65 + tier * 2.9) * 0.5 + 0.5) * 1.9) * (0.4 + pBot * 0.6);
                if (absDx > baseHalf + edgeJitter) continue;

                const distFromBottom = localBottom - y;
                const isSideEdge = absDx > baseHalf - 2.3;
                const isBottomTip = distFromBottom <= 2 && wave > -0.15;

                // Снежные подушечки на внешних краях лап
                const snowChance =
                    (isSideEdge && fracY > 0.32 && fracY < 0.86) ||
                    (isBottomTip && normX > 0.42 && wave > 0.42);
                const hasSnow = snowChance && (Math.sin(x * 0.32 + tier * 2.1) > -0.2);

                let col: number;
                if (hasSnow) {
                    const snowHi = dx < baseHalf * 0.25 && distFromBottom >= 1;
                    col = snowHi ? C_SNOW_HI : C_SNOW_MID;
                    pineMask[y * SCENE_W + x] = 2;
                } else {
                    const topShade = fracY < 0.24 && tier > 0 ? -0.34 : 0;
                    const sideLight = -dx / Math.max(12, baseHalf) * 0.28;
                    const boughRelief = wave * 0.2;
                    const tipHighlight = isBottomTip ? 0.22 : 0;
                    const v = Math.max(0, Math.min(1, 0.48 + topShade + sideLight + boughRelief + tipHighlight));

                    const d = bayer(x, y);
                    if (v < 0.22) col = C_PINE_0;
                    else if (v < 0.42) col = (v - 0.22) / 0.20 > d ? C_PINE_2 : C_PINE_1;
                    else if (v < 0.65) col = (v - 0.42) / 0.23 > d ? C_PINE_3 : C_PINE_2;
                    else if (v < 0.86) col = (v - 0.65) / 0.21 > d ? C_PINE_4 : C_PINE_3;
                    else col = C_PINE_4;
                    pineMask[y * SCENE_W + x] = 1;
                }

                setPx(x, y, col);
            }
        }
    }

    // Коническая верхушка под звезду
    for (let y = 26; y <= 34; y++) {
        const half = Math.max(1, Math.round((y - 26) * 0.65));
        for (let dx = -half; dx <= half; dx++) {
            setPx(cx + dx, y, dx < 0 ? C_PINE_3 : C_PINE_2);
            pineMask[y * SCENE_W + (cx + dx)] = 1;
        }
    }

    // 1px чёткий тёмный пиксельный контур по силуэту кроны
    for (let y = 24; y < 240; y++) {
        for (let x = cx - 102; x <= cx + 102; x++) {
            if (pineMask[y * SCENE_W + x] !== 0) continue;
            const touches =
                pineMask[y * SCENE_W + (x - 1)] > 0 ||
                pineMask[y * SCENE_W + (x + 1)] > 0 ||
                pineMask[(y - 1) * SCENE_W + x] > 0 ||
                pineMask[(y + 1) * SCENE_W + x] > 0;
            if (touches) {
                setPx(x, y, C_OUTLINE);
            }
        }
    }

    // ── 12. 6 гирлянд с 54 мигающими пиксельными лампочками на большой ёлке ──
    const treeBulbs: SceneBulb[] = [];
    const strandYs = [58, 86, 116, 148, 180, 212];
    strandYs.forEach((sy, sIdx) => {
        const frac = (sy - 31) / 196;
        const half = Math.round((10 + Math.pow(frac, 0.91) * 80) * 0.88);
        const x0 = cx - half;
        const x1 = cx + half;
        const sag = 6 + sIdx * 2.5;
        const tilt = sIdx % 2 === 0 ? 4 : -4;

        const steps = Math.max(16, half * 2);
        for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const wx = Math.round(x0 + (x1 - x0) * u);
            const wy = Math.round(sy + (u - 0.5) * tilt + Math.sin(u * Math.PI) * sag);
            if (pineMask[wy * SCENE_W + wx] > 0) {
                setPx(wx, wy, C_PINE_0);
            }
        }

        const bulbCount = 5 + sIdx * 2;
        for (let b = 0; b < bulbCount; b++) {
            const u = (b + 0.5) / bulbCount;
            const bx = Math.round(x0 + (x1 - x0) * u);
            const by = Math.round(sy + (u - 0.5) * tilt + Math.sin(u * Math.PI) * sag);
            const pal = fencePal[(sIdx * 3 + b) % fencePal.length];
            treeBulbs.push({
                x: bx,
                y: by,
                color: pal.color,
                glow: pal.glow,
                group: (sIdx + b) % 4
            });
        }
    });

    // ── 13. Золотая 15x15 пиксельная звезда на макушке ──
    const starSprite = [
        '.......w.......',
        '.......y.......',
        '......ywy......',
        '......ywy......',
        '.....gywyg.....',
        '.y..gywwwyg..y.',
        '..yygwwwwwgyy..',
        'wywwwwwwwwwwwyw',
        '..yygwwwwwgyy..',
        '.y..gywwwyg..y.',
        '.....gywyg.....',
        '......ygy......',
        '......gyg......',
        '.......g.......',
        '...............'
    ];
    const starPal: Record<string, number> = {
        w: rgba32('#fffdf0'),
        y: rgba32('#ffd95c'),
        g: rgba32('#d98218')
    };
    const starOX = cx - 7;
    const starOY = 12;
    for (let sy = 0; sy < starSprite.length; sy++) {
        for (let sx = 0; sx < starSprite[sy].length; sx++) {
            const ch = starSprite[sy][sx];
            if (ch !== '.' && starPal[ch]) {
                setPx(starOX + sx, starOY + sy, starPal[ch]);
            }
        }
    }

    const starSparkles = [
        { x: cx - 11, y: 15, group: 0 },
        { x: cx + 11, y: 16, group: 1 },
        { x: cx - 10, y: 24, group: 2 },
        { x: cx + 10, y: 23, group: 3 },
        { x: cx, y: 9, group: 1 }
    ];

    // ── 14. 5 ярких пиксельных подарков и уютный напольный фонарик под ёлкой ──
    const drawPixelGift = (
        gx: number,
        gy: number,
        w: number,
        h: number,
        boxDark: string,
        boxMain: string,
        boxHi: string,
        ribMain: string,
        ribHi: string
    ) => {
        const cD = rgba32(boxDark);
        const cM = rgba32(boxMain);
        const cH = rgba32(boxHi);
        const cR = rgba32(ribMain);
        const cRH = rgba32(ribHi);
        const midX = Math.floor(w / 2);

        fillRect(gx - 1, gy + h, w + 2, 2, C_SNOW_DEEP);
        for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
                const isBorder = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
                if (isBorder) {
                    setPx(gx + dx, gy + dy, C_OUTLINE);
                } else if (dx === midX || dx === midX - 1) {
                    setPx(gx + dx, gy + dy, dy <= 3 ? cRH : cR);
                } else if (dy === 4) {
                    setPx(gx + dx, gy + dy, C_OUTLINE);
                } else if (dy < 4) {
                    setPx(gx + dx, gy + dy, dy === 1 ? cH : cM);
                } else if (dx > w - 4 || dy > h - 3) {
                    setPx(gx + dx, gy + dy, cD);
                } else {
                    setPx(gx + dx, gy + dy, cM);
                }
            }
        }
        setPx(gx - 1, gy + 1, C_OUTLINE);
        setPx(gx - 1, gy + 2, C_OUTLINE);
        setPx(gx + w, gy + 1, C_OUTLINE);
        setPx(gx + w, gy + 2, C_OUTLINE);
        setPx(gx + midX - 3, gy - 1, cR);
        setPx(gx + midX - 2, gy - 2, cRH);
        setPx(gx + midX - 1, gy - 1, cRH);
        setPx(gx + midX, gy - 1, cRH);
        setPx(gx + midX + 1, gy - 2, cRH);
        setPx(gx + midX + 2, gy - 1, cR);
    };

    drawPixelGift(206, 232, 22, 18, '#7a122e', '#cc2147', '#f76381', '#e8a21c', '#ffe985');
    drawPixelGift(232, 236, 26, 17, '#134e78', '#1d84bd', '#5fd2f7', '#cbd5e1', '#ffffff');
    drawPixelGift(264, 234, 22, 19, '#0d4a36', '#188255', '#42c983', '#e8a21c', '#ffe985');
    drawPixelGift(292, 232, 20, 18, '#3b1566', '#742ec2', '#b474f7', '#f7b731', '#fff099');
    drawPixelGift(316, 238, 17, 14, '#92400e', '#d97706', '#fbbf24', '#dc2626', '#fca5a5');

    // Напольный пиксельный фонарик в сугробе слева от ёлки
    const lx = snowLanternX;
    const ly = snowLanternY;
    fillRect(lx - 5, ly, 11, 2, C_IRON);
    fillRect(lx - 4, ly - 1, 9, 1, C_SNOW_HI);
    fillRect(lx - 2, ly - 2, 5, 1, C_IRON_HI);
    fillRect(lx - 4, ly + 2, 9, 11, C_IRON);
    fillRect(lx - 3, ly + 3, 7, 9, rgba32('#f59e0b'));
    fillRect(lx - 2, ly + 4, 5, 7, rgba32('#fde68a'));
    fillRect(lx - 5, ly + 13, 11, 2, C_IRON);
    fillRect(lx - 4, ly + 14, 9, 1, C_IRON_HI);

    // ── 15. Звёзды, фейерверки и 2-слойный пиксельный снегопад ──
    const stars: SceneStar[] = [];
    const starPalette = ['#ffffff', '#fef9c3', '#bae6fd', '#c4b5fd'];
    for (let i = 0; i < 92; i++) {
        const sx = Math.floor(rng() * SCENE_W);
        const sy = Math.floor(4 + rng() * 126);
        if ((sx - moonX) * (sx - moonX) + (sy - moonY) * (sy - moonY) < 260) continue;
        if (sy >= mountainHeight(sx) - 4) continue;
        if (pineMask[sy * SCENE_W + sx] > 0) continue;
        // Не ставим звёзды прямо за звездой на макушке
        if (Math.abs(sx - cx) < 16 && sy < 36) continue;
        stars.push({
            x: sx,
            y: sy,
            cross: i % 8 === 0,
            phase: Math.floor(rng() * 12),
            color: starPalette[i % starPalette.length]
        });
    }

    const fireworks: SceneFirework[] = [
        { cx: 94, cy: 52, color: '#fb7185', highlight: '#fff1f2', cycleLen: 38, offset: 4 },
        { cx: 158, cy: 38, color: '#facc15', highlight: '#fefce8', cycleLen: 48, offset: 22 },
        { cx: 382, cy: 48, color: '#38bdf8', highlight: '#e0f2fe', cycleLen: 42, offset: 14 },
        { cx: 488, cy: 62, color: '#4ade80', highlight: '#dcfce7', cycleLen: 52, offset: 32 }
    ];

    const snowflakes: SceneSnowflake[] = [];
    for (let i = 0; i < 90; i++) {
        snowflakes.push({
            x: rng() * SCENE_W,
            y: rng() * SCENE_H,
            speed: 7 + rng() * 12,
            drift: -2.8 + rng() * 5.6,
            bright: i % 3 !== 0,
            foreground: i % 3 === 0
        });
    }

    return {
        basePixels: buf,
        stars,
        fenceBulbs,
        treeBulbs,
        starSparkles,
        chimneys,
        lampHeads,
        cabinWindows,
        snowLanternFlame: { x: lx, y: ly + 7 },
        snowmanScarfTip: { x: smX + 5, y: smY - 18 },
        fireworks,
        snowflakes
    };
}
