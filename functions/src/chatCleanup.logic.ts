/**
 * Чистая логика чистки удалённых сообщений — БЕЗ firebase-импортов, чтобы её
 * покрывали юнит-тесты (chatCleanup.logic.test.ts). Триггеры в chatCleanup.ts
 * только оборачивают это в работу с Firestore/Storage.
 *
 * Два режима удаления (подтверждено Android 01.11.2026):
 *  • Личка (chat_media): приложение при удалении САМО чистит поля и ставит
 *    media_url=null — серверу остаётся удалить файл.
 *  • Группы и комментарии каналов (group_media): приложение ставит ТОЛЬКО
 *    is_deleted=true и не чистит ничего — сервер чистит поля И удаляет файл.
 */

/**
 * Поля группового сообщения с контентом (camelCase — формат старого приложения).
 * reply_to_* — цитата внутри сообщения; копии в ЧУЖИХ цитатах не трогаем.
 */
export const GROUP_CLEAR_FIELDS = [
  "text",
  "edited_text",
  "media_url",
  "stickerPackId",
  "stickerId",
  "reply_to_id",
  "reply_to_text",
  "reply_to_type",
  "reply_to_username",
] as const;

/**
 * Путь объекта Storage из download-URL Firebase
 * (…/o/<URL-encoded-path>?alt=media&token=…). null — если это не такой URL.
 * Расширение бывает разным (webm/m4a/jpg) — берём его из самого пути.
 * @param {unknown} mediaUrl значение поля media_url
 * @return {string | null} путь объекта в бакете или null
 */
export function parseStoragePath(mediaUrl: unknown): string | null {
  if (typeof mediaUrl !== "string" || !mediaUrl) return null;
  const m = mediaUrl.match(/\/o\/([^?]+)/);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

/** Снимок документа сообщения (нужные поля). */
export interface MsgLike {
  is_deleted?: boolean;
  media_url?: unknown;
  [k: string]: unknown;
}

/** План чистки по переходу состояния. */
export interface CleanupPlan {
  /** Сработал ли переход is_deleted false→true. */
  act: boolean;
  /** Путь файла в Storage к удалению (или null, если файла нет). */
  filePath: string | null;
  /** Поля документа к очистке (пусто для лички — её чистит клиент). */
  clearFields: string[];
}

/**
 * План чистки по снимкам before/after.
 * Строго переход is_deleted false→true: иначе сам апдейт-очистка полей (в
 * группах) перезапустил бы триггер в цикле, а реакции/прочтения/правки — зря.
 * @param {MsgLike | undefined} before снимок до апдейта
 * @param {MsgLike | undefined} after снимок после апдейта
 * @param {"dm" | "group"} kind тип чата
 * @return {CleanupPlan} что делать
 */
export function computeCleanup(
  before: MsgLike | undefined,
  after: MsgLike | undefined,
  kind: "dm" | "group",
): CleanupPlan {
  const was = before?.is_deleted === true;
  const now = after?.is_deleted === true;
  if (was || !now) return {act: false, filePath: null, clearFields: []};
  return {
    act: true,
    filePath: parseStoragePath(before?.media_url),
    clearFields: kind === "group" ? [...GROUP_CLEAR_FIELDS] : [],
  };
}
