/**
 * Чистая логика покупки/применения обоев группы — без firebase, для юнит-тестов.
 * Инвариант: клиент не решает (см. .claude/rules/economy.md). Баланс и владение
 * считает и пишет только сервер (функция в groupWallpaper.ts).
 *
 * Модель (решение Ориона — Вариант А): обои = позиции shop_items (`gwall_*`).
 * Куплено для группы — остаётся за ней навсегда (ownedWallpapers), повторное
 * применение бесплатно; новые платные — списываем цену.
 */

export type WallpaperPlan =
  | { action: "buy"; cost: number }
  | { action: "apply_free" }
  | { action: "error"; code: "permission-denied" | "failed-precondition"; reason: string };

/**
 * Что делать с запросом на обои.
 * @param {object} p параметры решения
 * @param {boolean} p.isOwner владелец ли группы вызывающий
 * @param {boolean} p.onSale продаётся ли предмет сейчас
 * @param {boolean} p.alreadyOwned есть ли обои уже у группы
 * @param {number} p.credits баланс вызывающего
 * @param {number} p.price цена предмета
 * @return {WallpaperPlan} план: купить / применить бесплатно / ошибка
 */
export function planWallpaperPurchase(p: {
  isOwner: boolean;
  onSale: boolean;
  alreadyOwned: boolean;
  credits: number;
  price: number;
}): WallpaperPlan {
  if (!p.isOwner) {
    return {action: "error", code: "permission-denied", reason: "Только владелец группы."};
  }
  // Куплено для группы ранее — применяем бесплатно, баланс не трогаем.
  if (p.alreadyOwned) return {action: "apply_free"};
  if (!p.onSale) {
    return {action: "error", code: "failed-precondition", reason: "Обои сейчас не продаются."};
  }
  if (!Number.isFinite(p.price) || p.price < 0) {
    return {action: "error", code: "failed-precondition", reason: "Цена не задана."};
  }
  if (!Number.isFinite(p.credits) || p.credits < p.price) {
    return {action: "error", code: "failed-precondition", reason: "Недостаточно средств."};
  }
  return {action: "buy", cost: p.price};
}
