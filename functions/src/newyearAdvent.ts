/**
 * Серверные Cloud Functions для новогоднего кейса с игрушками и
 * подземного адвент-календаря (21–31 декабря 2026) на /newyear.
 *
 * Коллекция advent_2026/{uid} закрыта на запись с клиента в firestore.rules.
 */

import * as crypto from "crypto";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { assertNotBanned, assertEmailVerified, checkGlobalRateLimit } from "./guards";
import { econOp } from "./activity/log";
import { ADVENT_COLLECTION } from "./newyearTree.logic";
import {
  rollOrnamentCase,
  validateAdventClaim,
} from "./newyearAdvent.logic";

const HOUR_MS = 60 * 60 * 1000;
const CASE_LIMIT_PER_HOUR = 25;
const CLAIM_LIMIT_PER_HOUR = 25;

/**
 * Открыть новогодний кейс и получить случайную игрушку для ёлки.
 * Каждый зарегистрированный пользователь получает 1 стартовый кейс бесплатно;
 * дополнительные кейсы выпадают в новогоднем календаре под ёлкой.
 */
export const openOrnamentCase = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Требуется авторизация.");
  }

  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);
  await checkGlobalRateLimit(uid, "newyear_case", CASE_LIMIT_PER_HOUR, HOUR_MS);

  const db = admin.firestore();
  const adventRef = db.collection(ADVENT_COLLECTION).doc(uid);
  const userRef = db.collection("users").doc(uid);

  try {
    const result = await db.runTransaction(async (t) => {
      const [adventSnap, userSnap] = await Promise.all([
        t.get(adventRef),
        t.get(userRef),
      ]);

      if (!userSnap.exists) {
        throw new HttpsError("not-found", "Профиль пользователя не найден.");
      }

      const data = adventSnap.exists ? adventSnap.data() || {} : {};
      const starterGranted = data.starter_granted === true;
      const storedTokens = typeof data.case_tokens === "number" && Number.isFinite(data.case_tokens)
        ? Math.max(0, Math.floor(data.case_tokens))
        : 0;
      const availableTokens = starterGranted ? storedTokens : storedTokens + 1;

      if (availableTokens <= 0) {
        throw new HttpsError(
          "failed-precondition",
          "Нет доступных кейсов. Забери новые кейсы в новогоднем календаре под ёлкой!",
        );
      }

      const unlockedSkins: string[] = Array.isArray(data.unlocked_skins)
        ? data.unlocked_skins.filter((s: unknown): s is string => typeof s === "string")
        : [];
      const rollCount = typeof data.roll_count === "number" && Number.isFinite(data.roll_count)
        ? Math.max(0, Math.floor(data.roll_count))
        : 0;

      const rarityRoll = crypto.randomInt(0, 1_000_000) / 1_000_000;
      const roll = rollOrnamentCase(
        unlockedSkins,
        rarityRoll,
        (len) => crypto.randomInt(0, len),
      );

      const nextUnlocked = unlockedSkins.includes(roll.skin)
        ? unlockedSkins
        : [...unlockedSkins, roll.skin];
      const nextTokens = availableTokens - 1;

      t.set(
        adventRef,
        {
          starter_granted: true,
          case_tokens: nextTokens,
          unlocked_skins: nextUnlocked,
          roll_count: rollCount + 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );

      let newCredits: number | null = null;
      if (roll.duplicateCredits > 0) {
        const userData = userSnap.data() || {};
        const curCredits = typeof userData.casino_credits === "number" &&
          Number.isFinite(userData.casino_credits)
          ? userData.casino_credits
          : 0;
        newCredits = curCredits + roll.duplicateCredits;
        t.update(userRef, {
          casino_credits: newCredits,
          econ_op: econOp("newyear_case_dup", roll.skin),
        });
      }

      return {
        skin: roll.skin,
        rarity: roll.rarity,
        isDuplicate: roll.isDuplicate,
        duplicateCredits: roll.duplicateCredits,
        unlockedSkins: nextUnlocked,
        caseTokens: nextTokens,
        newCredits,
      };
    });

    return {
      status: "success",
      ...result,
    };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    console.error("[openOrnamentCase] failed:", err);
    throw new HttpsError("internal", "Не удалось открыть новогодний кейс.");
  }
});

/**
 * Забрать подарок дня из новогоднего календаря (21–31 декабря 2026).
 * Сервер сам проверяет дату по Минску (UTC+3) и атомарно начисляет награду.
 */
export const claimAdventDay = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Требуется авторизация.");
  }

  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);
  await checkGlobalRateLimit(uid, "advent_claim", CLAIM_LIMIT_PER_HOUR, HOUR_MS);

  const day = request.data?.day;
  const db = admin.firestore();
  const adventRef = db.collection(ADVENT_COLLECTION).doc(uid);
  const userRef = db.collection("users").doc(uid);
  const now = new Date();

  try {
    const result = await db.runTransaction(async (t) => {
      const [adventSnap, userSnap] = await Promise.all([
        t.get(adventRef),
        t.get(userRef),
      ]);

      if (!userSnap.exists) {
        throw new HttpsError("not-found", "Профиль пользователя не найден.");
      }

      const data = adventSnap.exists ? adventSnap.data() || {} : {};
      const claimedDays: number[] = Array.isArray(data.claimed_days)
        ? data.claimed_days.filter((d: unknown): d is number => typeof d === "number")
        : [];

      const check = validateAdventClaim(day, claimedDays, now);
      if (!check.ok) {
        throw new HttpsError(check.code, check.message);
      }

      const reward = check.reward;
      const starterGranted = data.starter_granted === true;
      const storedTokens = typeof data.case_tokens === "number" && Number.isFinite(data.case_tokens)
        ? Math.max(0, Math.floor(data.case_tokens))
        : 0;
      const baseTokens = starterGranted ? storedTokens : storedTokens + 1;
      const nextTokens = baseTokens + (reward.cases ?? 0);

      const unlockedSkins: string[] = Array.isArray(data.unlocked_skins)
        ? data.unlocked_skins.filter((s: unknown): s is string => typeof s === "string")
        : [];
      const nextUnlocked = reward.exclusiveSkin && !unlockedSkins.includes(reward.exclusiveSkin)
        ? [...unlockedSkins, reward.exclusiveSkin]
        : unlockedSkins;
      const nextClaimed = [...claimedDays, reward.day].sort((a, b) => a - b);

      t.set(
        adventRef,
        {
          starter_granted: true,
          claimed_days: nextClaimed,
          case_tokens: nextTokens,
          unlocked_skins: nextUnlocked,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );

      let newCredits: number | null = null;
      let newShards: number | null = null;
      if ((reward.credits ?? 0) > 0 || (reward.shards ?? 0) > 0) {
        const userData = userSnap.data() || {};
        const userUpdate: {
          econ_op: ReturnType<typeof econOp>;
          casino_credits?: number;
          glitch_shards?: number;
        } = {
          econ_op: econOp("advent_2026", `day_${reward.day}`),
        };
        if ((reward.credits ?? 0) > 0) {
          const curCredits = typeof userData.casino_credits === "number" &&
            Number.isFinite(userData.casino_credits)
            ? userData.casino_credits
            : 0;
          newCredits = curCredits + (reward.credits ?? 0);
          userUpdate.casino_credits = newCredits;
        }
        if ((reward.shards ?? 0) > 0) {
          const curShards = typeof userData.glitch_shards === "number" &&
            Number.isFinite(userData.glitch_shards)
            ? userData.glitch_shards
            : 0;
          newShards = curShards + (reward.shards ?? 0);
          userUpdate.glitch_shards = newShards;
        }
        t.update(userRef, userUpdate);
      }

      return {
        day: reward.day,
        reward,
        claimedDays: nextClaimed,
        unlockedSkins: nextUnlocked,
        caseTokens: nextTokens,
        newCredits,
        newShards,
      };
    });

    return {
      status: "success",
      ...result,
    };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    console.error("[claimAdventDay] failed:", err);
    throw new HttpsError("internal", "Не удалось открыть подарок календаря.");
  }
});
