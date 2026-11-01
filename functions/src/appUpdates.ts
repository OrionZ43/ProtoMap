/**
 * Уведомление о новой версии приложения. Админ меняет system/android_app.latest
 * → тихий data-пуш по теме FCM "app_updates" (на неё подписано приложение, вместе
 * с объявлениями). Текст строит телефон и показывает «Что нового» только если его
 * versionCode ниже latest. См. docs/CHAT_CONTRACTS.md.
 *
 * ⚠️ Поведение (отправка в тему) проверяется на эмуляторе/в проде до релиза.
 */

import {onDocumentUpdated} from "firebase-functions/v2/firestore";
import {getMessaging} from "firebase-admin/messaging";
import {FIRESTORE_REGION} from "./activity/log";

export const onAppVersionBumped = onDocumentUpdated(
  {document: "system/android_app", region: FIRESTORE_REGION},
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    const latest = after?.latest;
    // Только когда latest реально изменился (не на правку flags/maintenance).
    if (typeof latest !== "number" || before?.latest === latest) return;
    try {
      await getMessaging().send({
        topic: "app_updates",
        data: {type: "app_update", versionCode: String(latest)},
        android: {priority: "normal"},
      });
      console.log(`[appUpdates] пуш app_update versionCode=${latest} в тему app_updates`);
    } catch (e) {
      console.error("[appUpdates] отправка в тему не удалась:", e);
    }
  },
);
