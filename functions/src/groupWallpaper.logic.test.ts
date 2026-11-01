import {describe, it, expect} from "vitest";
import {planWallpaperPurchase} from "./groupWallpaper.logic";

const base = {isOwner: true, onSale: true, alreadyOwned: false, credits: 1000, price: 100};

describe("planWallpaperPurchase", () => {
  it("владелец, продаётся, хватает — покупка на цену", () => {
    expect(planWallpaperPurchase(base)).toEqual({action: "buy", cost: 100});
  });

  it("не владелец — отказ", () => {
    const p = planWallpaperPurchase({...base, isOwner: false});
    expect(p).toEqual({action: "error", code: "permission-denied", reason: expect.any(String)});
  });

  it("уже куплено группой — применяем бесплатно (баланс не трогаем)", () => {
    expect(planWallpaperPurchase({...base, alreadyOwned: true})).toEqual({action: "apply_free"});
  });

  it("уже куплено важнее нехватки денег — всё равно бесплатно", () => {
    expect(planWallpaperPurchase({...base, alreadyOwned: true, credits: 0}))
      .toEqual({action: "apply_free"});
  });

  it("не продаётся — отказ", () => {
    expect(planWallpaperPurchase({...base, onSale: false}).action).toBe("error");
  });

  it("не хватает средств — отказ failed-precondition", () => {
    const p = planWallpaperPurchase({...base, credits: 50});
    expect(p).toEqual({action: "error", code: "failed-precondition", reason: expect.any(String)});
  });

  it("цена не задана (NaN) — отказ", () => {
    expect(planWallpaperPurchase({...base, price: NaN}).action).toBe("error");
  });

  it("ровно хватает — покупка", () => {
    expect(planWallpaperPurchase({...base, credits: 100, price: 100})).toEqual({action: "buy", cost: 100});
  });
});
