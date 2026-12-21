import {describe, it, expect} from "vitest";
import {
  ALL_ORNAMENT_SKINS,
  isPointInsideTree,
  sanitizeWish,
  treeHalfWidthAtY,
  validateTreeOrnamentInput,
} from "./newyearTree.logic";
import {
  ADVENT_SCHEDULE,
  DUPLICATE_CASE_CREDITS,
  getUnlockedAdventDay,
  rollOrnamentCase,
  validateAdventClaim,
} from "./newyearAdvent.logic";

describe("newyearTree.logic — крона, кейсовые скины и пожелания", () => {
  it("поддерживает все 28 видов игрушек", () => {
    expect(ALL_ORNAMENT_SKINS.length).toBe(28);
  });

  it("принимает точки внутри кроны и отклоняет за её пределами", () => {
    expect(isPointInsideTree(50, 50)).toBe(true);
    expect(isPointInsideTree(50, 15)).toBe(true);
    expect(isPointInsideTree(50, 81)).toBe(true);
    expect(isPointInsideTree(20, 80)).toBe(true);
    expect(isPointInsideTree(80, 80)).toBe(true);

    expect(isPointInsideTree(50, 10)).toBe(false);
    expect(isPointInsideTree(50, 85)).toBe(false);
    expect(isPointInsideTree(25, 20)).toBe(false);
    expect(isPointInsideTree(5, 80)).toBe(false);
    expect(treeHalfWidthAtY(5)).toBe(0);
  });

  it("чистит невидимые и управляющие символы из пожелания", () => {
    expect(sanitizeWish("  С Новым\n\tгодом!\u200B\u202E  ")).toBe("С Новым годом!");
    expect(sanitizeWish(null)).toBe("");
  });

  it("запрещает вешать неоткрытую игрушку и разрешает открытую из кейса или адвента", () => {
    const lockedBase = validateTreeOrnamentInput({
      skin: "ball_ruby",
      x: 50,
      y: 50,
      wish: "",
      unlockedSkins: [],
    });
    expect(lockedBase.ok).toBe(false);
    if (!lockedBase.ok) expect(lockedBase.code).toBe("permission-denied");

    const okFromCase = validateTreeOrnamentInput({
      skin: "visor_proto",
      x: 50,
      y: 50,
      wish: "Привет!",
      unlockedSkins: ["visor_proto"],
    });
    expect(okFromCase.ok).toBe(true);

    const okExisting = validateTreeOrnamentInput({
      skin: "ball_gold",
      x: 52,
      y: 55,
      wish: "",
      unlockedSkins: [],
      currentPlacedSkin: "ball_gold",
    });
    expect(okExisting.ok).toBe(true);

    const lockedAdvent = validateTreeOrnamentInput({
      skin: "advent_crown_2027",
      x: 50,
      y: 50,
      wish: "",
      unlockedSkins: ["ball_ruby"],
    });
    expect(lockedAdvent.ok).toBe(false);
  });
});

describe("newyearAdvent.logic — адвент 21–31 декабря и рулетка кейса", () => {
  it("содержит ровно 11 дней с 21 по 31 декабря", () => {
    expect(ADVENT_SCHEDULE.map((d) => d.day)).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]);
  });

  it("верно считает доступный день по Минску (UTC+3)", () => {
    // 20 дек 20:59 UTC = 20 дек 23:59 Минск → ещё 0
    expect(getUnlockedAdventDay(new Date("2026-12-20T20:59:00Z"))).toBe(0);
    // 20 дек 21:01 UTC = 21 дек 00:01 Минск → день 21!
    expect(getUnlockedAdventDay(new Date("2026-12-20T21:01:00Z"))).toBe(21);
    // 25 дек 12:00 UTC → день 25
    expect(getUnlockedAdventDay(new Date("2026-12-25T12:00:00Z"))).toBe(25);
    // 3 янв 2027 → грейс-период, доступны все до 31
    expect(getUnlockedAdventDay(new Date("2027-01-03T12:00:00Z"))).toBe(31);
    // 8 янв 2027 → закрыто (-1)
    expect(getUnlockedAdventDay(new Date("2027-01-08T00:00:00Z"))).toBe(-1);
  });

  it("валидирует открытие дня: разрешает прошлые/сегодняшний, блокирует будущие и повторные", () => {
    const dec23 = new Date("2026-12-23T12:00:00Z");
    expect(validateAdventClaim(21, [], dec23).ok).toBe(true);
    expect(validateAdventClaim(23, [], dec23).ok).toBe(true);

    const future = validateAdventClaim(24, [], dec23);
    expect(future.ok).toBe(false);

    const dup = validateAdventClaim(21, [21], dec23);
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.code).toBe("already-exists");
  });

  it("рулетка кейса уважает редкости и предпочитает неоткрытые скины", () => {
    const leg = rollOrnamentCase([], 0.99, () => 0);
    expect(leg.rarity).toBe("legendary");
    expect(leg.skin).toBe("visor_proto");
    expect(leg.isDuplicate).toBe(false);
    expect(leg.duplicateCredits).toBe(0);

    // Если все 3 легендарки уже есть — повтор даёт компенсацию кредитами
    const legDup = rollOrnamentCase(["visor_proto", "ram_festive", "fox_plush"], 0.99, () => 0);
    expect(legDup.isDuplicate).toBe(true);
    expect(legDup.duplicateCredits).toBe(DUPLICATE_CASE_CREDITS);

    // В common если 7 из 8 открыты — обязательно выпадет 8-й неоткрытый
    const lastCommon = rollOrnamentCase(
      [
        "ball_ruby",
        "ball_gold",
        "ball_cyan",
        "ball_emerald",
        "candy_cane",
        "pine_cone",
        "tangerine",
      ],
      0.1,
      () => 0,
    );
    expect(lastCommon.skin).toBe("sock_festive");
    expect(lastCommon.isDuplicate).toBe(false);
  });
});
