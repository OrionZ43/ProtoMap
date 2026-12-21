/**
 * Геометрия новогодней ёлки сообщества, каталог из 17 пиксельных игрушек
 * с редкостями для кейсов и расписание адвент-календаря (21–31 декабря 2026).
 *
 * Формула кроны и расписание 1:1 совпадают с серверными:
 *  - functions/src/newyearTree.logic.ts
 *  - functions/src/newyearAdvent.logic.ts
 */

export const TREE_CENTER_X = 50;
export const TREE_Y_MIN = 15;
export const TREE_Y_MAX = 81;
export const WISH_MAX_LENGTH = 80;
export const DUPLICATE_CASE_CREDITS = 75;
export const MINSK_OFFSET_MS = 3 * 60 * 60 * 1000;

export type OrnamentRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'advent';

export const CASE_ORNAMENT_SKINS = [
    // Common (52%)
    'ball_ruby',
    'ball_gold',
    'ball_cyan',
    'ball_emerald',
    'candy_cane',
    'pine_cone',
    'tangerine',
    'sock_festive',
    // Rare (30%)
    'ball_violet',
    'bell_gold',
    'snowflake_ice',
    'gingerbread',
    'mitten_red',
    'gift_mini',
    'candle_warm',
    'acorn_gold',
    // Epic (14%)
    'star_crystal',
    'lantern_warm',
    'snowman_mini',
    'snow_globe',
    'cup_cocoa',
    'reindeer_plush',
    // Legendary (4%)
    'visor_proto',
    'ram_festive',
    'fox_plush'
] as const;

export const ADVENT_ORNAMENT_SKINS = [
    'advent_comet',
    'advent_aurora_orb',
    'advent_crown_2027'
] as const;

export const BASE_ORNAMENT_SKINS = CASE_ORNAMENT_SKINS;

export type CaseOrnamentSkin = (typeof CASE_ORNAMENT_SKINS)[number];
export type AdventOrnamentSkin = (typeof ADVENT_ORNAMENT_SKINS)[number];
export type TreeOrnamentSkin = CaseOrnamentSkin | AdventOrnamentSkin;

export interface OrnamentSkinMeta {
    id: TreeOrnamentSkin;
    i18nKey: string;
    rarity: OrnamentRarity;
    accent: string;
    adventOnly: boolean;
    adventDay?: number;
}

export const RARITY_STYLE: Record<
    OrnamentRarity,
    { color: string; bg: string; border: string; i18nKey: string }
> = {
    common: {
        color: '#cbd5e1',
        bg: '#16243b',
        border: '#64748b',
        i18nKey: 'newyear_tree.rarity.common'
    },
    rare: {
        color: '#7dd3fc',
        bg: '#0c2742',
        border: '#38bdf8',
        i18nKey: 'newyear_tree.rarity.rare'
    },
    epic: {
        color: '#d8b4fe',
        bg: '#261447',
        border: '#a855f7',
        i18nKey: 'newyear_tree.rarity.epic'
    },
    legendary: {
        color: '#fef08a',
        bg: '#382507',
        border: '#facc15',
        i18nKey: 'newyear_tree.rarity.legendary'
    },
    advent: {
        color: '#6ee7b7',
        bg: '#0a2e2a',
        border: '#34d399',
        i18nKey: 'newyear_tree.rarity.advent'
    }
};

export const ORNAMENT_CATALOG: readonly OrnamentSkinMeta[] = [
    // Common (52%)
    { id: 'ball_ruby', i18nKey: 'newyear_tree.skins.ball_ruby', rarity: 'common', accent: '#f43f5e', adventOnly: false },
    { id: 'ball_gold', i18nKey: 'newyear_tree.skins.ball_gold', rarity: 'common', accent: '#fbbf24', adventOnly: false },
    { id: 'ball_cyan', i18nKey: 'newyear_tree.skins.ball_cyan', rarity: 'common', accent: '#22d3ee', adventOnly: false },
    { id: 'ball_emerald', i18nKey: 'newyear_tree.skins.ball_emerald', rarity: 'common', accent: '#10b981', adventOnly: false },
    { id: 'candy_cane', i18nKey: 'newyear_tree.skins.candy_cane', rarity: 'common', accent: '#fb7185', adventOnly: false },
    { id: 'pine_cone', i18nKey: 'newyear_tree.skins.pine_cone', rarity: 'common', accent: '#b45309', adventOnly: false },
    { id: 'tangerine', i18nKey: 'newyear_tree.skins.tangerine', rarity: 'common', accent: '#f97316', adventOnly: false },
    { id: 'sock_festive', i18nKey: 'newyear_tree.skins.sock_festive', rarity: 'common', accent: '#ef4444', adventOnly: false },
    // Rare (30%)
    { id: 'ball_violet', i18nKey: 'newyear_tree.skins.ball_violet', rarity: 'rare', accent: '#a855f7', adventOnly: false },
    { id: 'bell_gold', i18nKey: 'newyear_tree.skins.bell_gold', rarity: 'rare', accent: '#f59e0b', adventOnly: false },
    { id: 'snowflake_ice', i18nKey: 'newyear_tree.skins.snowflake_ice', rarity: 'rare', accent: '#bae6fd', adventOnly: false },
    { id: 'gingerbread', i18nKey: 'newyear_tree.skins.gingerbread', rarity: 'rare', accent: '#d97706', adventOnly: false },
    { id: 'mitten_red', i18nKey: 'newyear_tree.skins.mitten_red', rarity: 'rare', accent: '#ef4444', adventOnly: false },
    { id: 'gift_mini', i18nKey: 'newyear_tree.skins.gift_mini', rarity: 'rare', accent: '#f43f5e', adventOnly: false },
    { id: 'candle_warm', i18nKey: 'newyear_tree.skins.candle_warm', rarity: 'rare', accent: '#fde047', adventOnly: false },
    { id: 'acorn_gold', i18nKey: 'newyear_tree.skins.acorn_gold', rarity: 'rare', accent: '#eab308', adventOnly: false },
    // Epic (14%)
    { id: 'star_crystal', i18nKey: 'newyear_tree.skins.star_crystal', rarity: 'epic', accent: '#7dd3fc', adventOnly: false },
    { id: 'lantern_warm', i18nKey: 'newyear_tree.skins.lantern_warm', rarity: 'epic', accent: '#fdba74', adventOnly: false },
    { id: 'snowman_mini', i18nKey: 'newyear_tree.skins.snowman_mini', rarity: 'epic', accent: '#e0f2fe', adventOnly: false },
    { id: 'snow_globe', i18nKey: 'newyear_tree.skins.snow_globe', rarity: 'epic', accent: '#38bdf8', adventOnly: false },
    { id: 'cup_cocoa', i18nKey: 'newyear_tree.skins.cup_cocoa', rarity: 'epic', accent: '#fb7185', adventOnly: false },
    { id: 'reindeer_plush', i18nKey: 'newyear_tree.skins.reindeer_plush', rarity: 'epic', accent: '#d97706', adventOnly: false },
    // Legendary (4%)
    { id: 'visor_proto', i18nKey: 'newyear_tree.skins.visor_proto', rarity: 'legendary', accent: '#facc15', adventOnly: false },
    { id: 'ram_festive', i18nKey: 'newyear_tree.skins.ram_festive', rarity: 'legendary', accent: '#4ade80', adventOnly: false },
    { id: 'fox_plush', i18nKey: 'newyear_tree.skins.fox_plush', rarity: 'legendary', accent: '#fb923c', adventOnly: false },
    // Advent Exclusives (24, 28, 31 декабря)
    { id: 'advent_comet', i18nKey: 'newyear_tree.skins.advent_comet', rarity: 'advent', accent: '#38bdf8', adventOnly: true, adventDay: 24 },
    { id: 'advent_aurora_orb', i18nKey: 'newyear_tree.skins.advent_aurora_orb', rarity: 'advent', accent: '#34d399', adventOnly: true, adventDay: 28 },
    { id: 'advent_crown_2027', i18nKey: 'newyear_tree.skins.advent_crown_2027', rarity: 'advent', accent: '#facc15', adventOnly: true, adventDay: 31 }
];

export const ORNAMENT_BY_ID: Record<string, OrnamentSkinMeta> = Object.fromEntries(
    ORNAMENT_CATALOG.map((item) => [item.id, item])
);

export interface AdventDayReward {
    day: number;
    credits?: number;
    shards?: number;
    cases?: number;
    exclusiveSkin?: AdventOrnamentSkin;
}

export const ADVENT_SCHEDULE: readonly AdventDayReward[] = [
    { day: 21, cases: 1, credits: 150 },
    { day: 22, shards: 10 },
    { day: 23, credits: 250 },
    { day: 24, exclusiveSkin: 'advent_comet' },
    { day: 25, cases: 1, shards: 15 },
    { day: 26, credits: 300 },
    { day: 27, cases: 1, credits: 200 },
    { day: 28, exclusiveSkin: 'advent_aurora_orb' },
    { day: 29, shards: 25 },
    { day: 30, cases: 2, credits: 350 },
    { day: 31, exclusiveSkin: 'advent_crown_2027', credits: 5000, shards: 35 }
] as const;

export function getUnlockedAdventDay(now: Date): number {
    const shifted = new Date(now.getTime() + MINSK_OFFSET_MS);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    if (year < 2026) return 0;
    if (year === 2026) {
        if (month < 12 || day < 21) return 0;
        return Math.min(31, day);
    }
    if (year === 2027 && month === 1 && day <= 7) return 31;
    return -1;
}

export function rollDemoOrnamentCase(ownedSkins: readonly string[]): {
    skin: CaseOrnamentSkin;
    rarity: Exclude<OrnamentRarity, 'advent'>;
    isDuplicate: boolean;
    duplicateCredits: number;
} {
    const r = Math.random();
    const rarity: Exclude<OrnamentRarity, 'advent'> =
        r < 0.52 ? 'common' : r < 0.82 ? 'rare' : r < 0.96 ? 'epic' : 'legendary';
    const pool = ORNAMENT_CATALOG.filter((m) => m.rarity === rarity).map((m) => m.id as CaseOrnamentSkin);
    const owned = new Set(ownedSkins);
    const unowned = pool.filter((s) => !owned.has(s));
    const list = unowned.length > 0 ? unowned : pool;
    const skin = list[Math.floor(Math.random() * list.length)];
    const isDuplicate = owned.has(skin);
    return {
        skin,
        rarity,
        isDuplicate,
        duplicateCredits: isDuplicate ? DUPLICATE_CASE_CREDITS : 0
    };
}

export interface TreeOrnament {
    uid: string;
    username: string;
    avatar_url: string;
    equipped_frame: string;
    skin: TreeOrnamentSkin;
    x: number;
    y: number;
    wish: string;
    createdAt: string | null;
    updatedAt: string | null;
}

export function isValidOrnamentSkin(skin: string): skin is TreeOrnamentSkin {
    return skin in ORNAMENT_BY_ID;
}

/** Половина ширины кроны (0..100) на высоте y. */
export function treeHalfWidthAtY(y: number): number {
    if (!Number.isFinite(y) || y < TREE_Y_MIN || y > TREE_Y_MAX) return 0;
    const t = (y - TREE_Y_MIN) / (TREE_Y_MAX - TREE_Y_MIN);
    return 4.5 + 31.5 * Math.pow(t, 0.92);
}

/** Проверка попадания точки (x, y) строго внутрь кроны ёлки. */
export function isPointInsideTree(x: number, y: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (y < TREE_Y_MIN || y > TREE_Y_MAX) return false;
    const half = treeHalfWidthAtY(y);
    return Math.abs(x - TREE_CENTER_X) <= half;
}

/** Проецирует произвольный клик на ближайшую допустимую точку внутри кроны. */
export function clampPointToTree(x: number, y: number): { x: number; y: number } {
    const safeY = Math.min(TREE_Y_MAX - 1, Math.max(TREE_Y_MIN + 1, Number.isFinite(y) ? y : 50));
    const maxHalf = Math.max(2, treeHalfWidthAtY(safeY) - 1.2);
    const dx = (Number.isFinite(x) ? x : TREE_CENTER_X) - TREE_CENTER_X;
    const clampedX = TREE_CENTER_X + Math.max(-maxHalf, Math.min(maxHalf, dx));
    return {
        x: Math.round(clampedX * 100) / 100,
        y: Math.round(safeY * 100) / 100
    };
}

/** Подбирает свободную точку на ветках ёлки, максимально удалённую от других игрушек. */
export function pickRandomTreePoint(
    existing: ReadonlyArray<{ x: number; y: number }>,
    rng: () => number = Math.random
): { x: number; y: number } {
    let best = { x: 50, y: 48 };
    let bestMinDistSq = -1;

    for (let i = 0; i < 36; i++) {
        const u = Math.sqrt(Math.max(0.02, rng()));
        const y = TREE_Y_MIN + 2 + u * (TREE_Y_MAX - TREE_Y_MIN - 4);
        const half = Math.max(2, treeHalfWidthAtY(y) - 2.2);
        const x = TREE_CENTER_X + (rng() * 2 - 1) * half;

        let minDistSq = Infinity;
        for (const p of existing) {
            const dx = p.x - x;
            const dy = p.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < minDistSq) minDistSq = d2;
        }

        if (existing.length === 0) {
            return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
        }

        if (minDistSq > bestMinDistSq) {
            bestMinDistSq = minDistSq;
            best = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
        }
    }

    return best;
}

function makeDemoAvatar(letter: string, c1: string, c2: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="80" height="80" rx="40" fill="url(#g)"/><text x="40" y="51" text-anchor="middle" fill="#ffffff" font-family="Inter,sans-serif" font-size="34" font-weight="700">${letter}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Демо-игрушки для локального dev-предпросмотра. */
export function getDemoTreeOrnaments(): TreeOrnament[] {
    const baseTime = '2026-12-21T18:00:00.000Z';
    return [
        {
            uid: 'demo_orion',
            username: 'Orion_Z43',
            avatar_url: makeDemoAvatar('O', '#0ea5e9', '#1e1b4b'),
            equipped_frame: 'frame_aurora',
            skin: 'visor_proto',
            x: 50,
            y: 23.5,
            wish: 'С наступающим 2027! Спасибо всем, кто делает ProtoMap живым.',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_nova',
            username: 'NovaSpark',
            avatar_url: makeDemoAvatar('N', '#e11d48', '#4c0519'),
            equipped_frame: 'frame_pine_wreath',
            skin: 'ball_ruby',
            x: 42.5,
            y: 35.2,
            wish: 'Побольше оперативки и тёплых встреч в новом году!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_cryo',
            username: 'CryoByte',
            avatar_url: makeDemoAvatar('C', '#0284c7', '#082f49'),
            equipped_frame: 'frame_cryo',
            skin: 'snowflake_ice',
            x: 58.8,
            y: 38.6,
            wish: 'Пусть визор не запотевает даже в минус тридцать.',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_volt',
            username: 'VoltTail',
            avatar_url: makeDemoAvatar('V', '#d97706', '#451a03'),
            equipped_frame: 'frame_festive',
            skin: 'gingerbread',
            x: 35.4,
            y: 51.8,
            wish: 'Уютного Нового года, мандаринов и стабильного пинга!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_lyra',
            username: 'Lyra_07',
            avatar_url: makeDemoAvatar('L', '#7c3aed', '#2e1065'),
            equipped_frame: 'frame_starlight',
            skin: 'snowman_mini',
            x: 52.3,
            y: 49.4,
            wish: 'Мечтаю увидеть северное сияние вживую в 2027!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_koda',
            username: 'KodaMint',
            avatar_url: makeDemoAvatar('K', '#059669', '#022c22'),
            equipped_frame: '',
            skin: 'candy_cane',
            x: 66.2,
            y: 55.1,
            wish: 'Всем сладкого праздника и крутых артов!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_echo',
            username: 'EchoWave',
            avatar_url: makeDemoAvatar('E', '#0891b2', '#083344'),
            equipped_frame: 'frame_aurora',
            skin: 'mitten_red',
            x: 27.6,
            y: 66.5,
            wish: 'Обнимаю весь чат ProtoMap! Увидимся в 2027.',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_amber',
            username: 'AmberFox',
            avatar_url: makeDemoAvatar('A', '#ea580c', '#431407'),
            equipped_frame: 'frame_pine_wreath',
            skin: 'bell_gold',
            x: 45.2,
            y: 64.0,
            wish: 'Пусть каждый найдёт друзей на карте в своём городе.',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_pine',
            username: 'PineCone',
            avatar_url: makeDemoAvatar('P', '#047857', '#052e16'),
            equipped_frame: '',
            skin: 'lantern_warm',
            x: 61.5,
            y: 68.4,
            wish: 'С Новым годом из Сибири!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_sol',
            username: 'Solaris_99',
            avatar_url: makeDemoAvatar('S', '#ca8a04', '#422006'),
            equipped_frame: 'frame_starlight',
            skin: 'advent_crown_2027',
            x: 73.2,
            y: 74.2,
            wish: 'Сияйте ярче любой гирлянды!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_zephyr',
            username: 'Zephyr_RU',
            avatar_url: makeDemoAvatar('Z', '#2563eb', '#172554'),
            equipped_frame: 'frame_cryo',
            skin: 'advent_comet',
            x: 34.8,
            y: 75.5,
            wish: 'Бип-буп, всех с праздником!',
            createdAt: baseTime,
            updatedAt: baseTime
        },
        {
            uid: 'demo_aurora',
            username: 'VegaNorth',
            avatar_url: makeDemoAvatar('V', '#0d9488', '#134e4a'),
            equipped_frame: 'frame_festive',
            skin: 'advent_aurora_orb',
            x: 53.6,
            y: 76.0,
            wish: 'Мира, вдохновения и верных друзей рядом.',
            createdAt: baseTime,
            updatedAt: baseTime
        }
    ];
}
