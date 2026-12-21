/**
 * Чистая логика интерактивной новогодней ёлки сообщества (/newyear).
 *
 * Вынесена отдельно от newyearTree.ts, чтобы проверять геометрию кроны,
 * список разрешённых игрушек и очистку пожеланий юнит-тестами без Firestore.
 * Формула кроны 1:1 повторяет src/lib/newyear/treeGeometry.ts.
 */

export const TREE_COLLECTION = "newyear_tree_2027";
export const ADVENT_COLLECTION = "advent_2026";
export const TREE_CENTER_X = 50;
export const TREE_Y_MIN = 15;
export const TREE_Y_MAX = 81;
export const WISH_MAX_LENGTH = 80;

export type OrnamentRarity = "common" | "rare" | "epic" | "legendary" | "advent";

export const CASE_ORNAMENT_SKINS = [
  // Common (52%)
  "ball_ruby",
  "ball_gold",
  "ball_cyan",
  "ball_emerald",
  "candy_cane",
  "pine_cone",
  "tangerine",
  "sock_festive",
  // Rare (30%)
  "ball_violet",
  "bell_gold",
  "snowflake_ice",
  "gingerbread",
  "mitten_red",
  "gift_mini",
  "candle_warm",
  "acorn_gold",
  // Epic (14%)
  "star_crystal",
  "lantern_warm",
  "snowman_mini",
  "snow_globe",
  "cup_cocoa",
  "reindeer_plush",
  // Legendary (4%)
  "visor_proto",
  "ram_festive",
  "fox_plush",
] as const;

export const ADVENT_ORNAMENT_SKINS = [
  "advent_comet",
  "advent_aurora_orb",
  "advent_crown_2027",
] as const;

export const ALL_ORNAMENT_SKINS = [
  ...CASE_ORNAMENT_SKINS,
  ...ADVENT_ORNAMENT_SKINS,
] as const;

/** Оставлен для обратной совместимости импортов в тестах. */
export const BASE_ORNAMENT_SKINS = CASE_ORNAMENT_SKINS;

export type CaseOrnamentSkin = (typeof CASE_ORNAMENT_SKINS)[number];
export type AdventOrnamentSkin = (typeof ADVENT_ORNAMENT_SKINS)[number];
export type TreeOrnamentSkin = CaseOrnamentSkin | AdventOrnamentSkin;

export const ORNAMENT_RARITY: Record<TreeOrnamentSkin, OrnamentRarity> = {
  ball_ruby: "common",
  ball_gold: "common",
  ball_cyan: "common",
  ball_emerald: "common",
  candy_cane: "common",
  pine_cone: "common",
  tangerine: "common",
  sock_festive: "common",
  ball_violet: "rare",
  bell_gold: "rare",
  snowflake_ice: "rare",
  gingerbread: "rare",
  mitten_red: "rare",
  gift_mini: "rare",
  candle_warm: "rare",
  acorn_gold: "rare",
  star_crystal: "epic",
  lantern_warm: "epic",
  snowman_mini: "epic",
  snow_globe: "epic",
  cup_cocoa: "epic",
  reindeer_plush: "epic",
  visor_proto: "legendary",
  ram_festive: "legendary",
  fox_plush: "legendary",
  advent_comet: "advent",
  advent_aurora_orb: "advent",
  advent_crown_2027: "advent",
};

const ALL_SKIN_SET = new Set<string>(ALL_ORNAMENT_SKINS);
const ADVENT_SKIN_SET = new Set<string>(ADVENT_ORNAMENT_SKINS);

export type OrnamentValidationResult =
  | {
      ok: true;
      skin: TreeOrnamentSkin;
      x: number;
      y: number;
      wish: string;
    }
  | {
      ok: false;
      code: "invalid-argument" | "permission-denied";
      message: string;
    };

/**
 * Половина ширины кроны (в процентах 0..100) на высоте y.
 * За пределами кроны возвращает 0.
 * @param {number} y координата по вертикали (0..100)
 * @return {number} полуширина кроны
 */
export function treeHalfWidthAtY(y: number): number {
  if (!Number.isFinite(y) || y < TREE_Y_MIN || y > TREE_Y_MAX) return 0;
  const t = (y - TREE_Y_MIN) / (TREE_Y_MAX - TREE_Y_MIN);
  return 4.5 + 31.5 * Math.pow(t, 0.92);
}

/**
 * Проверяет, лежит ли точка (x, y) строго внутри силуэта новогодней ёлки.
 * @param {number} x координата X (0..100)
 * @param {number} y координата Y (0..100)
 * @return {boolean} true, если точка на ветках ёлки
 */
export function isPointInsideTree(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (y < TREE_Y_MIN || y > TREE_Y_MAX) return false;
  const half = treeHalfWidthAtY(y);
  return Math.abs(x - TREE_CENTER_X) <= half;
}

/**
 * Очищает текст пожелания: убирает управляющие и невидимые bidi/zero-width
 * символы, схлопывает переносы строк и повторные пробелы.
 * @param {unknown} raw сырое значение от клиента
 * @return {string} чистый однострочный plain-text
 */
export function sanitizeWish(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Валидирует параметры размещения игрушки на ёлке.
 * Проверяет, что выбранная игрушка открыта у пользователя (из кейса или адвента)
 * либо уже висит на его собственной ёлке.
 * @param {object} input сырые данные от клиента и список открытых скинов
 * @param {unknown} input.skin идентификатор скина игрушки
 * @param {unknown} input.x координата X (0..100)
 * @param {unknown} input.y координата Y (0..100)
 * @param {unknown} input.wish необязательное пожелание
 * @param {readonly string[]} [input.unlockedSkins] открытые скины пользователя
 * @param {string | null} [input.currentPlacedSkin] текущий скин пользователя на ёлке
 * @return {OrnamentValidationResult} результат проверки
 */
export function validateTreeOrnamentInput(input: {
  skin: unknown;
  x: unknown;
  y: unknown;
  wish: unknown;
  unlockedSkins?: readonly string[];
  currentPlacedSkin?: string | null;
}): OrnamentValidationResult {
  const skinRaw = typeof input.skin === "string" ? input.skin.trim() : "";

  if (!ALL_SKIN_SET.has(skinRaw)) {
    return {
      ok: false,
      code: "invalid-argument",
      message: "Неизвестный тип игрушки.",
    };
  }

  const unlocked = new Set(input.unlockedSkins ?? []);
  if (input.currentPlacedSkin) {
    unlocked.add(input.currentPlacedSkin);
  }
  if (!unlocked.has(skinRaw)) {
    return {
      ok: false,
      code: "permission-denied",
      message: ADVENT_SKIN_SET.has(skinRaw)
        ? "Эта игрушка открывается в новогоднем календаре под ёлкой."
        : "Сначала откройте новогодний кейс, чтобы получить игрушку.",
    };
  }

  const xNum = typeof input.x === "number" ? input.x : Number(input.x);
  const yNum = typeof input.y === "number" ? input.y : Number(input.y);
  if (!Number.isFinite(xNum) || !Number.isFinite(yNum)) {
    return {
      ok: false,
      code: "invalid-argument",
      message: "Некорректные координаты на ёлке.",
    };
  }

  const x = Math.round(xNum * 100) / 100;
  const y = Math.round(yNum * 100) / 100;

  if (!isPointInsideTree(x, y)) {
    return {
      ok: false,
      code: "invalid-argument",
      message: "Выберите точку на ветках ёлки.",
    };
  }

  if (input.wish !== undefined && input.wish !== null && typeof input.wish !== "string") {
    return {
      ok: false,
      code: "invalid-argument",
      message: "Пожелание должно быть текстом.",
    };
  }

  const wish = sanitizeWish(input.wish ?? "");
  if (wish.length > WISH_MAX_LENGTH) {
    return {
      ok: false,
      code: "invalid-argument",
      message: `Пожелание не должно превышать ${WISH_MAX_LENGTH} символов.`,
    };
  }

  return {
    ok: true,
    skin: skinRaw as TreeOrnamentSkin,
    x,
    y,
    wish,
  };
}
