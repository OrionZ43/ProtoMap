/**
 * Админ-начисление/списание ProtoCoins (решение Ориона, 2026-11-01: только
 * super_admin, лимит 100 000 за операцию, неизменяемый журнал).
 *
 * Клиент не решает баланс (см. .claude/rules/economy.md) — это серверный путь с
 * полной гвард-лестницей плюс проверкой роли super_admin. Чистая логика расчёта
 * и валидации — grantCredits.logic.ts (под юнит-тесты).
 *
 * Пишет атомарно две вещи:
 *  - users/{target}.casino_credits + econ_op — пометка «не прямая запись», БЕЗ
 *    личности админа: документ юзера читают все (см. econOp в activity/log.ts);
 *  - admin_audit/{id} — кто/кому/сколько/зачем/до/после. Читают только админы,
 *    пишет только сервер (правило admin_audit в firestore.rules), запись неизменяема.
 *
 * Самоначисление единственного super_admin (by === target) не блокируется —
 * оно всё равно в журнале; если понадобится запрет, добавить проверку здесь.
 *
 * ⚠️ Транзакция, запись журнала и правило admin_audit проверяются на эмуляторе
 * до деплоя.
 */

import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import {FieldValue} from "firebase-admin/firestore";
import {assertNotBanned, assertEmailVerified, checkGlobalRateLimit} from "./guards";
import {econOp} from "./activity/log";
import {planCreditGrant} from "./grantCredits.logic";

const HOUR_MS = 60 * 60 * 1000;

export const grantCredits = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);

  const db = admin.firestore();

  // Только super_admin: документ admins/{uid} с role === 'super_admin'.
  // То же условие, что isSuperAdmin() в firestore.rules.
  const adminDoc = await db.collection("admins").doc(uid).get();
  if (!adminDoc.exists || adminDoc.data()?.role !== "super_admin") {
    throw new HttpsError("permission-denied", "Только super_admin.");
  }

  await checkGlobalRateLimit(uid, "admin_grant", 60, HOUR_MS);

  const targetUid = String(request.data?.targetUid ?? "");
  const amount = Number(request.data?.amount);
  const reason = String(request.data?.reason ?? "");
  if (!targetUid) throw new HttpsError("invalid-argument", "targetUid обязателен.");

  const targetRef = db.collection("users").doc(targetUid);
  const auditRef = db.collection("admin_audit").doc();

  try {
    const result = await db.runTransaction(async (t) => {
      const targetDoc = await t.get(targetRef);
      if (!targetDoc.exists) throw new HttpsError("not-found", "Пользователь не найден.");
      const balance = Number(targetDoc.data()?.casino_credits ?? 0);

      const plan = planCreditGrant({amount, reason, balance});
      if (!plan.ok) throw new HttpsError(plan.code, plan.message);

      t.update(targetRef, {
        casino_credits: plan.newBalance,
        econ_op: econOp("admin_grant", amount),
      });
      t.set(auditRef, {
        action: "adjust_credits",
        by: uid,
        target: targetUid,
        amount,
        applied: plan.applied,
        reason: reason.trim(),
        balance_before: balance,
        balance_after: plan.newBalance,
        at: FieldValue.serverTimestamp(),
      });
      return {balance_after: plan.newBalance, applied: plan.applied};
    });
    console.log(`[grantCredits] ${uid} → ${targetUid}: ${result.applied} PC (баланс ${result.balance_after})`);
    return {status: "success", ...result};
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    console.error("[grantCredits] transaction failed:", e);
    throw new HttpsError("internal", "Transaction failed.");
  }
});
