/**
 * Покупка/применение обоев группы за ProtoCoins (решение Ориона: Вариант А —
 * обои = позиции shop_items `gwall_*`). Серверная функция: баланс, владение и
 * поле обоев пишет только сервер — клиент это не решает (см.
 * .claude/rules/economy.md). Правило groups закрывает wallpaperId/ownedWallpapers
 * от прямой записи клиентом. Чистая логика — groupWallpaper.logic.ts.
 *
 * ⚠️ Транзакция и записи в группу проверяются на эмуляторе до деплоя.
 */

import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import {FieldValue} from "firebase-admin/firestore";
import {assertNotBanned, assertEmailVerified, checkGlobalRateLimit} from "./guards";
import {econOp} from "./activity/log";
import {isOnSale, type SaleFields} from "./shopRules";
import {planWallpaperPurchase} from "./groupWallpaper.logic";

const HOUR_MS = 60 * 60 * 1000;

export const purchaseGroupWallpaper = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);
  await checkGlobalRateLimit(uid, "group_wallpaper", 30, HOUR_MS);

  const groupId = String(request.data?.groupId ?? "");
  const wallpaperId = String(request.data?.wallpaperId ?? "");
  if (!groupId || !wallpaperId) {
    throw new HttpsError("invalid-argument", "groupId и wallpaperId обязательны.");
  }

  const db = admin.firestore();
  const userRef = db.collection("users").doc(uid);
  const groupRef = db.collection("groups").doc(groupId);
  const itemRef = db.collection("shop_items").doc(wallpaperId);

  try {
    await db.runTransaction(async (t) => {
      const [userDoc, groupDoc, itemDoc] = await Promise.all([
        t.get(userRef), t.get(groupRef), t.get(itemRef),
      ]);
      if (!userDoc.exists) throw new HttpsError("not-found", "Пользователь не найден.");
      if (!groupDoc.exists) throw new HttpsError("not-found", "Группа не найдена.");
      if (!itemDoc.exists) throw new HttpsError("not-found", "Обои не найдены.");

      const user = userDoc.data() as {casino_credits?: number};
      const group = groupDoc.data() as {ownerUid?: string; ownedWallpapers?: unknown};
      const item = itemDoc.data() as SaleFields & {price?: number};
      const owned: string[] = Array.isArray(group.ownedWallpapers) ? group.ownedWallpapers : [];
      const credits = Number(user.casino_credits ?? 0);

      const plan = planWallpaperPurchase({
        isOwner: group.ownerUid === uid,
        onSale: isOnSale(wallpaperId, item, Date.now()),
        alreadyOwned: owned.includes(wallpaperId),
        credits,
        price: Number(item.price ?? NaN),
      });

      if (plan.action === "error") throw new HttpsError(plan.code, plan.reason);

      if (plan.action === "buy") {
        t.update(userRef, {
          casino_credits: credits - plan.cost,
          econ_op: econOp("group_wallpaper", wallpaperId),
        });
        t.update(groupRef, {
          wallpaperId,
          ownedWallpapers: FieldValue.arrayUnion(wallpaperId),
        });
      } else {
        // apply_free: обои уже куплены для группы — просто применяем, баланс не трогаем
        t.update(groupRef, {wallpaperId});
      }
    });
    return {status: "success"};
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    console.error("[groupWallpaper] transaction failed:", e);
    throw new HttpsError("internal", "Transaction failed.");
  }
});
