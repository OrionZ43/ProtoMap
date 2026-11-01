/**
 * Чистая логика админ-начисления/списания ProtoCoins (grantCredits).
 *
 * Онколл-обёртка, гвард-лестница, проверка super_admin и транзакция — в
 * grantCredits.ts (проверяются на эмуляторе). Здесь — только валидация входа и
 * расчёт нового баланса, чтобы покрыть юнит-тестами без Firestore.
 */

/** Предел одной операции по модулю, в PC (решение Ориона, 2026-11-01). */
export const GRANT_LIMIT = 100_000;

/** Предел длины причины — чтобы запись журнала не распухала. */
export const REASON_MAX = 500;

export type GrantPlan =
  | {ok: true; newBalance: number; applied: number}
  | {ok: false; code: "invalid-argument"; message: string};

/**
 * Проверяет сумму и причину, считает новый баланс. Списание (минус) не уводит
 * баланс в минус — упирается в ноль, поэтому фактически применённое (`applied`)
 * может быть меньше запрошенного по модулю; вызывающий кладёт в журнал и
 * запрошенное `amount`, и фактическое `applied`.
 * @param {object} p вход
 * @param {number} p.amount целое ≠ 0, |amount| ≤ GRANT_LIMIT (плюс — начислить, минус — списать)
 * @param {string} p.reason причина, непустая, ≤ REASON_MAX символов
 * @param {number} p.balance текущий баланс цели
 * @return {GrantPlan} план или ошибка
 */
export function planCreditGrant(
  p: {amount: number; reason: string; balance: number},
): GrantPlan {
  const {amount, reason, balance} = p;

  if (typeof amount !== "number" || !Number.isInteger(amount)) {
    return {ok: false, code: "invalid-argument", message: "Сумма должна быть целым числом."};
  }
  if (amount === 0) {
    return {ok: false, code: "invalid-argument", message: "Сумма не может быть нулём."};
  }
  if (Math.abs(amount) > GRANT_LIMIT) {
    return {ok: false, code: "invalid-argument", message: `Предел одной операции — ${GRANT_LIMIT} PC.`};
  }
  if (typeof reason !== "string" || reason.trim().length === 0) {
    return {ok: false, code: "invalid-argument", message: "Нужна причина."};
  }
  if (reason.trim().length > REASON_MAX) {
    return {ok: false, code: "invalid-argument", message: `Причина длиннее ${REASON_MAX} символов.`};
  }

  const base = Number.isFinite(balance) ? balance : 0;
  const newBalance = Math.max(0, base + amount);
  return {ok: true, newBalance, applied: newBalance - base};
}
