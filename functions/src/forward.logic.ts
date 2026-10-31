/**
 * Чистая логика пересылки сообщения (forwardMessage) — без firebase-импортов,
 * чтобы покрывалась юнит-тестами. Работу с Firestore/Storage делает forward.ts.
 *
 * Пересылаем ОДНО сообщение (личка→личка). Альбом (несколько IMAGE с общим
 * album_id) клиент пересылает как несколько вызовов; здесь album_id НЕ копируем,
 * чтобы пересланные снимки не склеились с чужим альбомом получателя.
 */

/** Участник личного чата: id чата — "uidA_uidB". */
export function isChatParticipant(chatId: string, uid: string): boolean {
  if (typeof chatId !== "string" || !chatId.includes("_")) return false;
  return chatId.split("_").includes(uid);
}

/**
 * Превью последнего сообщения — ОДИН в один с src/lib/utils/chatFormat.ts
 * previewFor (эмодзи и маскировка спойлеров), чтобы список чатов не разъехался.
 */
export function forwardPreview(type: string, text: string): string {
  switch ((type || "TEXT").toUpperCase()) {
    case "IMAGE":
      return "📷 Изображение";
    case "VOICE":
      return "🎙 Голосовое";
    case "STICKER":
      return "🌟 Стикер";
    default:
      // Спойлер в превью не раскрываем: ||...|| → ░░░ (как в previewFor)
      return (text || "").replace(/\|\|[^|\n]+?\|\|/g, "░░░");
  }
}

/** Пометка «переслано от …» в новом сообщении. */
export interface ForwardedFrom {
  author_uid: string;
  author_username: string;
  chatId: string;
  message_id: string;
}

export function buildForwardedFrom(
  sourceMsg: {author_uid?: unknown; author_username?: unknown},
  sourceChatId: string,
  messageId: string,
): ForwardedFrom {
  return {
    author_uid: typeof sourceMsg.author_uid === "string" ? sourceMsg.author_uid : "",
    author_username:
      typeof sourceMsg.author_username === "string" ? sourceMsg.author_username : "unknown",
    chatId: sourceChatId,
    message_id: messageId,
  };
}

/**
 * Путь-назначение для копии медиа: из исходного
 * chat_media/{srcChat}/{image|voice}/{srcMsg}.{ext} делаем
 * chat_media/{targetChat}/{image|voice}/{newMsg}.{ext} (тип и расширение
 * сохраняем). null — если путь не похож на chat_media-объект.
 */
export function buildForwardDestPath(
  sourcePath: string | null,
  targetChatId: string,
  newMsgId: string,
): string | null {
  if (!sourcePath) return null;
  const parts = sourcePath.split("/");
  if (parts[0] !== "chat_media" || parts.length < 4) return null;
  const type = parts[2];
  const file = parts[parts.length - 1];
  const dot = file.lastIndexOf(".");
  const ext = dot >= 0 ? file.slice(dot) : "";
  return `chat_media/${targetChatId}/${type}/${newMsgId}${ext}`;
}

/** Поля нового (пересланного) сообщения, кроме media_url, createdAt (их ставит функция). */
export interface ForwardedMessageBase {
  author_uid: string;
  author_username: string;
  text: string;
  type: string;
  sticker_pack_id: string | null;
  sticker_id: string | null;
  is_deleted: false;
  reactions: Record<string, never>;
  read_by: Record<string, never>;
  replyTo: null;
  forwarded_from: ForwardedFrom;
}

export function buildForwardedMessage(
  sourceMsg: Record<string, unknown>,
  callerUid: string,
  callerUsername: string,
  forwardedFrom: ForwardedFrom,
): ForwardedMessageBase {
  return {
    author_uid: callerUid,
    author_username: callerUsername,
    text: typeof sourceMsg.text === "string" ? sourceMsg.text : "",
    type: typeof sourceMsg.type === "string" ? sourceMsg.type : "TEXT",
    sticker_pack_id:
      typeof sourceMsg.sticker_pack_id === "string" ? sourceMsg.sticker_pack_id : null,
    sticker_id: typeof sourceMsg.sticker_id === "string" ? sourceMsg.sticker_id : null,
    is_deleted: false,
    reactions: {},
    read_by: {},
    replyTo: null,
    forwarded_from: forwardedFrom,
  };
}
