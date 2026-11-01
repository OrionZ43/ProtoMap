/**
 * Вкручивание упоминаний @ник: резолв ник→uid, пуш и строка в центр уведомлений.
 * Разбор текста — чистый parseMentions (mentions.logic.ts, покрыт тестами).
 *
 * Общий чат: вызывается из sendMessage после создания сообщения.
 * Группы/комментарии каналов: onCreate-триггер (клиент создаёт сообщение сам).
 *
 * Пуш — только НОВОМУ приложению (sendPushToNewApp): тип "mention" старое
 * приложение не понимает. Себя, несуществующих, забаненных и тех, кто внёс
 * отправителя в чёрный список, отсекают резолвер и хелперы. Не роняет вызвавшую
 * операцию (всё в try). Резолв ник→uid делает сервер (Admin SDK в обход
 * `list: if false`). ⚠️ Поведение (резолв/пуш) проверяется на эмуляторе до деплоя.
 */

import {onDocumentCreated} from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import {FIRESTORE_REGION} from "./activity/log";
import {sendPushToNewApp, writeNotification} from "./notifications";
import {parseMentions} from "./mentions.logic";

const db = () => admin.firestore();

/**
 * Найти @ники, резолвить в uid, отправить пуш и записать уведомление каждому.
 * @param {string} text текст сообщения
 * @param {string} actorUid кто упомянул
 * @param {string} actorName ник упомянувшего (для пуша)
 * @param {Record<string, string>} pushExtra доп. поля пуша (scope или groupId/topicId)
 * @param {Record<string, string>} target адресация строки уведомления (пусто = без перехода)
 * @return {Promise<void>}
 */
export async function notifyMentions(
  text: string,
  actorUid: string,
  actorName: string,
  pushExtra: Record<string, string>,
  target: Record<string, string>,
): Promise<void> {
  try {
    const nicks = parseMentions(text);
    if (nicks.length === 0) return;
    const body = text.slice(0, 120);
    const seen = new Set<string>([actorUid]); // себя не уведомляем
    await Promise.all(nicks.map(async (nick) => {
      const snap = await db().collection("users")
        .where("username", "==", nick).limit(1).get();
      if (snap.empty) return;
      const uid = snap.docs[0].id;
      if (seen.has(uid)) return;
      seen.add(uid);
      await Promise.all([
        sendPushToNewApp(uid, {type: "mention", actorUid, actorName, body, ...pushExtra}, actorUid),
        writeNotification(uid, actorUid, "mention", body, target),
      ]);
    }));
  } catch (e) {
    console.error("[mentions] notifyMentions failed:", e);
  }
}

/**
 * Упоминания в сообщениях групп и комментариях каналов (клиент создаёт сам —
 * нужен onCreate-триггер). Общий чат идёт через sendMessage, не сюда.
 */
export const onGroupMessageMentions = onDocumentCreated(
  {document: "groups/{groupId}/topics/{topicId}/messages/{messageId}", region: FIRESTORE_REGION},
  async (event) => {
    const data = event.data?.data();
    if (!data || data.is_deleted === true) return;
    const text = typeof data.text === "string" ? data.text : "";
    const actorUid = typeof data.author_uid === "string" ? data.author_uid : "";
    if (!text || !actorUid) return;
    const actorName = typeof data.author_username === "string" ? data.author_username : "";
    const {groupId, topicId} = event.params as {groupId: string; topicId: string};
    await notifyMentions(text, actorUid, actorName, {groupId, topicId}, {groupId, topicId});
  },
);
