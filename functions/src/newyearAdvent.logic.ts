/**
 * Чистая логика новогоднего адвент-календаря (21–31 декабря 2026) и
 * системы выпадения игрушек из кейсов (/newyear).
 */

import {
  CASE_ORNAMENT_SKINS,
  ORNAMENT_RARITY,
  type AdventOrnamentSkin,
  type CaseOrnamentSkin,
  type OrnamentRarity,
} from "./newyearTree.logic";

export const ADVENT_START_DAY = 21;
export const ADVENT_END_DAY = 31;
export const DUPLICATE_CASE_CREDITS = 75;
export const MINSK_OFFSET_MS = 3 * 60 * 60 * 1000; // Europe/Minsk = UTC+3 круглый год

export interface AdventDayReward {
  day: number;
  credits?: number;
  shards?: number;
  cases?: number;
  exclusiveSkin?: AdventOrnamentSkin;
}

export const ADVENT_SCHEDULE: readonly AdventDayReward[] = [
  {day: 21, cases: 1, credits: 150},
  {day: 22, shards: 10},
  {day: 23, credits: 250},
  {day: 24, exclusiveSkin: "advent_comet"},
  {day: 25, cases: 1, shards: 15},
  {day: 26, credits: 300},
  {day: 27, cases: 1, credits: 200},
  {day: 28, exclusiveSkin: "advent_aurora_orb"},
  {day: 29, shards: 25},
  {day: 30, cases: 2, credits: 350},
  {day: 31, exclusiveSkin: "advent_crown_2027", credits: 5000, shards: 35},
] as const;

export const ADVENT_BY_DAY: Record<number, AdventDayReward> = Object.fromEntries(
  ADVENT_SCHEDULE.map((entry) => [entry.day, entry]),
);

const TIER_POOLS: Record<Exclude<OrnamentRarity, "advent">, CaseOrnamentSkin[]> = {
  common: CASE_ORNAMENT_SKINS.filter((s) => ORNAMENT_RARITY[s] === "common"),
  rare: CASE_ORNAMENT_SKINS.filter((s) => ORNAMENT_RARITY[s] === "rare"),
  epic: CASE_ORNAMENT_SKINS.filter((s) => ORNAMENT_RARITY[s] === "epic"),
  legendary: CASE_ORNAMENT_SKINS.filter((s) => ORNAMENT_RARITY[s] === "legendary"),
};

/**
 * Возвращает год, месяц (1..12) и день месяца (1..31) по времени Минска (UTC+3).
 * @param {Date} now текущее серверное время
 * @return {{year: number, month: number, day: number}} дата по Минску
 */
export function getMinskDateParts(now: Date): {year: number; month: number; day: number} {
  const shifted = new Date(now.getTime() + MINSK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/**
 * Вычисляет максимальный доступный день календаря (21..31) на момент `now`:
 *  - до 21.12.2026 → 0 (ещё не начался)
 *  - 21–31.12.2026 → текущий день месяца (21..31)
 *  - 1–7.01.2027 → 31 (неделя после Нового года, чтобы забрать подарки)
 *  - с 8.01.2027 → -1 (ивент завершён)
 * @param {Date} now текущее время
 * @return {number} максимальный открытый день или 0 / -1
 */
export function getUnlockedAdventDay(now: Date): number {
  const {year, month, day} = getMinskDateParts(now);
  if (year < 2026) return 0;
  if (year === 2026) {
    if (month < 12) return 0;
    if (day < ADVENT_START_DAY) return 0;
    return Math.min(ADVENT_END_DAY, day);
  }
  if (year === 2027 && month === 1 && day <= 7) {
    return ADVENT_END_DAY;
  }
  return -1;
}

/**
 * Проверяет, можно ли забрать конкретный день календаря.
 * @param {number} day номер дня (21..31)
 * @param {readonly number[]} claimedDays уже забранные дни
 * @param {Date} now текущее время
 * @return {{ok: true, reward: AdventDayReward} | {ok: false, code: string, message: string}}
 */
export function validateAdventClaim(
  day: unknown,
  claimedDays: readonly number[],
  now: Date,
):
  | {ok: true; reward: AdventDayReward}
  | {ok: false; code: "invalid-argument" | "failed-precondition" | "already-exists"; message: string} {
  if (typeof day !== "number" || !Number.isInteger(day) || !ADVENT_BY_DAY[day]) {
    return {
      ok: false,
      code: "invalid-argument",
      message: "Некорректный день календаря.",
    };
  }

  const maxDay = getUnlockedAdventDay(now);
  if (maxDay === -1) {
    return {
      ok: false,
      code: "failed-precondition",
      message: "Новогодний календарь 2026 уже закрыт.",
    };
  }
  if (maxDay === 0 || day > maxDay) {
    return {
      ok: false,
      code: "failed-precondition",
      message: `Окошко за ${day} декабря ещё закрыто.`,
    };
  }
  if (claimedDays.includes(day)) {
    return {
      ok: false,
      code: "already-exists",
      message: "Подарок за этот день уже получен.",
    };
  }

  return {ok: true, reward: ADVENT_BY_DAY[day]};
}

export interface CaseRollResult {
  skin: CaseOrnamentSkin;
  rarity: Exclude<OrnamentRarity, "advent">;
  isDuplicate: boolean;
  duplicateCredits: number;
}

/**
 * Выпадение игрушки из новогодней коробки:
 *  52% common · 30% rare · 14% epic · 4% legendary.
 * Внутри выпавшей редкости отдаёт приоритет ещё не открытым игрушкам;
 * если в этой редкости уже всё собрано — выдаёт дубликат + 75 кредитов.
 * @param {readonly string[]} ownedSkins уже открытые скины
 * @param {number} rarityRoll число в [0, 1)
 * @param {(len: number) => number} pickIndex выбор индекса в [0, len)
 * @return {CaseRollResult} выпавшая игрушка и компенсация при дубликате
 */
export function rollOrnamentCase(
  ownedSkins: readonly string[],
  rarityRoll: number,
  pickIndex: (len: number) => number,
): CaseRollResult {
  const r = Math.max(0, Math.min(0.999999, rarityRoll));
  let rarity: Exclude<OrnamentRarity, "advent">;
  if (r < 0.52) rarity = "common";
  else if (r < 0.82) rarity = "rare";
  else if (r < 0.96) rarity = "epic";
  else rarity = "legendary";

  const owned = new Set(ownedSkins);
  const pool = TIER_POOLS[rarity];
  const unowned = pool.filter((s) => !owned.has(s));
  const candidates = unowned.length > 0 ? unowned : pool;
  const idx = Math.max(0, Math.min(candidates.length - 1, pickIndex(candidates.length)));
  const skin = candidates[idx];
  const isDuplicate = owned.has(skin);

  return {
    skin,
    rarity,
    isDuplicate,
    duplicateCredits: isDuplicate ? DUPLICATE_CASE_CREDITS : 0,
  };
}
