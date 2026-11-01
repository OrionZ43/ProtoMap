import {describe, it, expect} from "vitest";
import {planCreditGrant, GRANT_LIMIT, REASON_MAX} from "./grantCredits.logic";

describe("planCreditGrant — валидация и расчёт", () => {
  it("начисляет: баланс растёт на сумму", () => {
    const r = planCreditGrant({amount: 1000, reason: "компенсация", balance: 500});
    expect(r).toEqual({ok: true, newBalance: 1500, applied: 1000});
  });

  it("списывает: баланс падает на сумму", () => {
    const r = planCreditGrant({amount: -1000, reason: "откат накрутки", balance: 1500});
    expect(r).toEqual({ok: true, newBalance: 500, applied: -1000});
  });

  it("списание не уводит в минус — упирается в ноль, applied меньше запрошенного", () => {
    const r = planCreditGrant({amount: -2000, reason: "откат", balance: 1500});
    expect(r).toEqual({ok: true, newBalance: 0, applied: -1500});
  });

  it("ровно на пределе (плюс и минус) — ок", () => {
    expect(planCreditGrant({amount: GRANT_LIMIT, reason: "x", balance: 0}).ok).toBe(true);
    expect(planCreditGrant({amount: -GRANT_LIMIT, reason: "x", balance: GRANT_LIMIT}).ok).toBe(true);
  });

  it("за пределом (плюс и минус) — ошибка", () => {
    expect(planCreditGrant({amount: GRANT_LIMIT + 1, reason: "x", balance: 0}).ok).toBe(false);
    expect(planCreditGrant({amount: -(GRANT_LIMIT + 1), reason: "x", balance: 0}).ok).toBe(false);
  });

  it("ноль — ошибка", () => {
    expect(planCreditGrant({amount: 0, reason: "x", balance: 0}).ok).toBe(false);
  });

  it("не целое — ошибка", () => {
    expect(planCreditGrant({amount: 1000.5, reason: "x", balance: 0}).ok).toBe(false);
  });

  it("NaN / Infinity / не число — ошибка", () => {
    expect(planCreditGrant({amount: NaN, reason: "x", balance: 0}).ok).toBe(false);
    expect(planCreditGrant({amount: Infinity, reason: "x", balance: 0}).ok).toBe(false);
    // @ts-expect-error — защита от не-числа в рантайме (тип говорит number)
    expect(planCreditGrant({amount: "100", reason: "x", balance: 0}).ok).toBe(false);
  });

  it("пустая причина (включая только пробелы) — ошибка", () => {
    expect(planCreditGrant({amount: 100, reason: "", balance: 0}).ok).toBe(false);
    expect(planCreditGrant({amount: 100, reason: "   ", balance: 0}).ok).toBe(false);
  });

  it("причина длиннее предела — ошибка", () => {
    const long = "а".repeat(REASON_MAX + 1);
    expect(planCreditGrant({amount: 100, reason: long, balance: 0}).ok).toBe(false);
  });

  it("битый баланс (NaN) считается как 0", () => {
    const r = planCreditGrant({amount: 100, reason: "x", balance: NaN});
    expect(r).toEqual({ok: true, newBalance: 100, applied: 100});
  });

  it("код ошибки — invalid-argument", () => {
    const r = planCreditGrant({amount: 0, reason: "x", balance: 0});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("invalid-argument");
  });
});
