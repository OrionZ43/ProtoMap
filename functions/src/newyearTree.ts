/**
 * Серверные Cloud Functions для интерактивной новогодней ёлки (/newyear).
 *
 * Коллекция newyear_tree_2027/{uid} закрыта на запись с клиента
 * (allow write: if false в firestore.rules). Все изменения идут через
 * placeTreeOrnament и removeTreeOrnament с полной гвард-лестницей,
 * проверкой профиля из users/{uid} и серверным rate limit.
 */

import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import {FieldValue} from "firebase-admin/firestore";
import {assertNotBanned, assertEmailVerified, checkGlobalRateLimit} from "./guards";
import {
  TREE_COLLECTION,
  validateTreeOrnamentInput,
} from "./newyearTree.logic";

const HOUR_MS = 60 * 60 * 1000;
const PLACE_LIMIT_PER_HOUR = 15;
const REMOVE_LIMIT_PER_HOUR = 20;

/**
 * Повесить или обновить свою игрушку на новогодней ёлке сообщества.
 * 1 игрушка на пользователя (ключ документа — uid).
 * Ник, аватар и рамка всегда подтягиваются с сервера из users/{uid}.
 */
export const placeTreeOrnament = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Требуется авторизация.");
  }

  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);
  await checkGlobalRateLimit(uid, "tree_ornament", PLACE_LIMIT_PER_HOUR, HOUR_MS);

  const db = admin.firestore();
  const docRef = db.collection(TREE_COLLECTION).doc(uid);
  const [userSnap, adventSnap, existingTreeSnap] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("advent_2026").doc(uid).get(),
    docRef.get(),
  ]);

  if (!userSnap.exists) {
    throw new HttpsError("not-found", "Профиль пользователя не найден.");
  }

  const userData = userSnap.data() || {};
  const adventData = adventSnap.exists ? adventSnap.data() || {} : {};
  const unlockedSkins: string[] = Array.isArray(adventData.unlocked_skins)
    ? adventData.unlocked_skins.filter((s: unknown): s is string => typeof s === "string")
    : [];
  const currentPlacedSkin = existingTreeSnap.exists &&
    typeof existingTreeSnap.data()?.skin === "string"
    ? (existingTreeSnap.data()?.skin as string)
    : null;

  const check = validateTreeOrnamentInput({
    skin: request.data?.skin,
    x: request.data?.x,
    y: request.data?.y,
    wish: request.data?.wish,
    unlockedSkins,
    currentPlacedSkin,
  });

  if (!check.ok) {
    throw new HttpsError(check.code, check.message);
  }

  const username = typeof userData.username === "string" && userData.username.trim()
    ? userData.username.trim()
    : "Protogen";
  const avatarUrl = typeof userData.avatar_url === "string" ? userData.avatar_url : "";
  const equippedFrame = typeof userData.equipped_frame === "string"
    ? userData.equipped_frame
    : "";

  try {
    const isNew = await db.runTransaction(async (t) => {
      const existing = await t.get(docRef);
      const basePayload = {
        uid,
        username,
        avatar_url: avatarUrl,
        equipped_frame: equippedFrame,
        skin: check.skin,
        x: check.x,
        y: check.y,
        wish: check.wish,
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (existing.exists) {
        t.set(docRef, basePayload, {merge: true});
        return false;
      }

      t.set(docRef, {
        ...basePayload,
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });

    const nowIso = new Date().toISOString();
    return {
      status: "success",
      isNew,
      ornament: {
        uid,
        username,
        avatar_url: avatarUrl,
        equipped_frame: equippedFrame,
        skin: check.skin,
        x: check.x,
        y: check.y,
        wish: check.wish,
        updatedAt: nowIso,
      },
    };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    console.error("[placeTreeOrnament] failed:", err);
    throw new HttpsError("internal", "Не удалось повесить игрушку.");
  }
});

/**
 * Снять свою игрушку с ёлки (или чужую — если вызывает администратор).
 * Удаление чужой игрушки админом пишется в admin_audit.
 */
export const removeTreeOrnament = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Требуется авторизация.");
  }

  const callerUid = request.auth.uid;
  await assertNotBanned(request);
  await checkGlobalRateLimit(callerUid, "tree_ornament_remove", REMOVE_LIMIT_PER_HOUR, HOUR_MS);

  const requestedTarget = typeof request.data?.targetUid === "string"
    ? request.data.targetUid.trim()
    : "";
  const targetUid = requestedTarget || callerUid;

  const db = admin.firestore();
  let isAdminModeration = false;

  if (targetUid !== callerUid) {
    const adminDoc = await db.collection("admins").doc(callerUid).get();
    if (!adminDoc.exists) {
      throw new HttpsError("permission-denied", "Можно снять только свою игрушку.");
    }
    isAdminModeration = true;
  }

  const docRef = db.collection(TREE_COLLECTION).doc(targetUid);
  const snap = await docRef.get();
  if (!snap.exists) {
    return {status: "success", removed: false, targetUid};
  }

  const prevData = snap.data() || {};
  await docRef.delete();

  if (isAdminModeration) {
    await db.collection("admin_audit").add({
      action: "remove_tree_ornament",
      by: callerUid,
      target: targetUid,
      previousWish: typeof prevData.wish === "string" ? prevData.wish : "",
      previousSkin: typeof prevData.skin === "string" ? prevData.skin : "",
      at: FieldValue.serverTimestamp(),
    });
  }

  return {status: "success", removed: true, targetUid};
});
