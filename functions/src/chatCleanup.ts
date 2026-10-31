/**
 * Серверная уборка после удаления сообщений: удаляет осиротевшие файлы в Storage,
 * а в группах/комментариях каналов ещё и чистит поля документа (приложение их
 * там не чистит — только ставит is_deleted). См. chatCleanup.logic.ts и
 * docs/CHAT_FEATURES_SCHEMA.md §6.
 *
 * Почему сервер, а не клиент: у chat_media в storage.rules намеренно
 * `delete: if false`, а чистить чужие сообщения (модерация) клиентские правила
 * и не должны позволять. Admin SDK обходит правила.
 */

import {onDocumentUpdated} from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import {FieldValue} from "firebase-admin/firestore";
import {FIRESTORE_REGION} from "./activity/log";
import {computeCleanup, type MsgLike} from "./chatCleanup.logic";

/** Код «объект не найден» в GCS — файл уже удалён, это не ошибка. */
const NOT_FOUND = 404;

/**
 * Удалить файл в дефолтном бакете. 404 — файла уже нет, молча пропускаем.
 * @param {string | null} path путь объекта
 * @return {Promise<void>}
 */
async function deleteFile(path: string | null): Promise<void> {
  if (!path) return;
  try {
    await admin.storage().bucket().file(path).delete();
  } catch (e) {
    if ((e as {code?: number}).code !== NOT_FOUND) {
      console.error(`[chatCleanup] не удалось удалить ${path}:`, e);
    }
  }
}

/**
 * Личка: приложение само чистит поля и ставит media_url=null — серверу остаётся
 * только убрать файл. Путь берём из before (в after media_url уже null).
 */
export const onDmMessageSoftDeleted = onDocumentUpdated(
  {document: "chats/{chatId}/messages/{messageId}", region: FIRESTORE_REGION},
  async (event) => {
    const plan = computeCleanup(
      event.data?.before.data() as MsgLike | undefined,
      event.data?.after.data() as MsgLike | undefined,
      "dm",
    );
    if (!plan.act) return;
    await deleteFile(plan.filePath);
  },
);

/**
 * Группы и комментарии каналов (groups/{groupId}/topics/{topicId}/messages):
 * приложение ставит ТОЛЬКО is_deleted — сервер чистит поля и удаляет файл.
 * Рекурсии нет: наш update оставляет is_deleted=true, а computeCleanup требует
 * перехода false→true, поэтому второй запуск ничего не делает.
 */
export const onGroupMessageSoftDeleted = onDocumentUpdated(
  {
    document: "groups/{groupId}/topics/{topicId}/messages/{messageId}",
    region: FIRESTORE_REGION,
  },
  async (event) => {
    const before = event.data?.before.data() as MsgLike | undefined;
    const after = event.data?.after.data() as MsgLike | undefined;
    const plan = computeCleanup(before, after, "group");
    if (!plan.act) return;

    const tasks: Promise<unknown>[] = [deleteFile(plan.filePath)];
    const ref = event.data?.after.ref;
    if (ref && plan.clearFields.length > 0) {
      const updates: Record<string, FieldValue> = {};
      for (const f of plan.clearFields) updates[f] = FieldValue.delete();
      tasks.push(ref.update(updates));
    }
    await Promise.all(tasks);
  },
);
