/**
 * Пересылка ОДНОГО сообщения личка→личка (forwardMessage). Копирует медиа
 * получателю, чтобы удаление оригинала не ломало пересланное, и создаёт новое
 * сообщение с пометкой forwarded_from. Альбом клиент пересылает как несколько
 * вызовов (album_id не копируем — см. forward.logic.ts).
 *
 * Почему сервер: у chat_media в storage.rules запись/удаление клиенту закрыты, и
 * копировать файл в чужую папку клиент не должен. Admin SDK обходит правила.
 *
 * ⚠️ Копия файла и сборка download-URL (токен) ПРОВЕРЯЮТСЯ на эмуляторе Storage
 * до деплоя — готовой схемы в репозитории не было. Чистая логика (пути, поля,
 * превью, участие) — в forward.logic.ts, покрыта юнит-тестами.
 */

import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import {FieldValue} from "firebase-admin/firestore";
import {randomUUID} from "crypto";
import {assertNotBanned, assertEmailVerified, checkGlobalRateLimit} from "./guards";
import {isBlockedBy, BLOCKED_MESSAGE} from "./blocklist";
import {parseStoragePath} from "./chatCleanup.logic";
import {
  isChatParticipant,
  forwardPreview,
  buildForwardedFrom,
  buildForwardDestPath,
  buildForwardedMessage,
} from "./forward.logic";

const HOUR_MS = 60 * 60 * 1000;

export const forwardMessage = onCall(async (request) => {
  if (request.app == undefined) {
    throw new HttpsError("failed-precondition", "App Check required.");
  }
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const uid = request.auth.uid;
  await assertNotBanned(request);
  assertEmailVerified(request.auth);
  await checkGlobalRateLimit(uid, "forward_message", 60, HOUR_MS);

  const sourceChatId = String(request.data?.sourceChatId ?? "");
  const messageId = String(request.data?.messageId ?? "");
  const targetChatId = String(request.data?.targetChatId ?? "");
  if (!sourceChatId || !messageId || !targetChatId) {
    throw new HttpsError("invalid-argument",
      "sourceChatId, messageId, targetChatId обязательны.");
  }
  if (!isChatParticipant(sourceChatId, uid) || !isChatParticipant(targetChatId, uid)) {
    throw new HttpsError("permission-denied", "Вы не участник одного из чатов.");
  }

  const db = admin.firestore();
  const partnerUid = targetChatId.split("_").find((id) => id !== uid) ?? uid;
  const isSelf = partnerUid === uid; // «Избранное» (self-chat)
  if (!isSelf && await isBlockedBy(partnerUid, uid)) {
    throw new HttpsError("permission-denied", BLOCKED_MESSAGE);
  }

  const srcSnap = await db.doc(`chats/${sourceChatId}/messages/${messageId}`).get();
  if (!srcSnap.exists) throw new HttpsError("not-found", "Исходное сообщение не найдено.");
  const src = srcSnap.data() as Record<string, unknown>;
  if (src.is_deleted === true) {
    throw new HttpsError("failed-precondition", "Нельзя переслать удалённое сообщение.");
  }

  const [callerSnap, partnerSnap] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    isSelf ? Promise.resolve(null) : db.doc(`users/${partnerUid}`).get(),
  ]);
  const callerUsername = String(callerSnap.data()?.username ?? "unknown");
  const callerAvatar = (callerSnap.data()?.avatar_url as string) ?? null;

  const newRef = db.collection(`chats/${targetChatId}/messages`).doc();
  const forwardedFrom = buildForwardedFrom(src, sourceChatId, messageId);
  const base = buildForwardedMessage(src, uid, callerUsername, forwardedFrom);

  // Копия медиа (IMAGE/VOICE) в папку получателя + собственный download-токен.
  let mediaUrl: string | null = null;
  const type = String(src.type ?? "TEXT").toUpperCase();
  if (type === "IMAGE" || type === "VOICE") {
    const srcPath = parseStoragePath(src.media_url);
    const destPath = buildForwardDestPath(srcPath, targetChatId, newRef.id);
    if (srcPath && destPath) {
      const bucket = admin.storage().bucket();
      const token = randomUUID();
      await bucket.file(srcPath).copy(bucket.file(destPath));
      await bucket.file(destPath).setMetadata({
        metadata: {firebaseStorageDownloadTokens: token},
      });
      mediaUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/` +
        `${encodeURIComponent(destPath)}?alt=media&token=${token}`;
    }
  }

  await newRef.set({...base, media_url: mediaUrl, createdAt: FieldValue.serverTimestamp()});

  // Карточка целевого чата: превью, участники, непрочитанное партнёру (не себе).
  const participants: Record<string, {username: string; avatarUrl: string | null}> = {
    [uid]: {username: callerUsername, avatarUrl: callerAvatar},
  };
  const chatUpdate: Record<string, unknown> = {
    lastMessage: forwardPreview(base.type, base.text),
    lastMessageTimestamp: FieldValue.serverTimestamp(),
    participantIds: isSelf ? [uid] : [uid, partnerUid],
  };
  if (!isSelf) {
    participants[partnerUid] = {
      username: String(partnerSnap?.data()?.username ?? "Unknown"),
      avatarUrl: (partnerSnap?.data()?.avatar_url as string) ?? null,
    };
    chatUpdate.unreadCount = {[partnerUid]: FieldValue.increment(1)};
  }
  chatUpdate.participants = participants;
  await db.doc(`chats/${targetChatId}`).set(chatUpdate, {merge: true});

  return {id: newRef.id, mediaCopied: mediaUrl !== null};
});
