/**
 * Чистый разбор упоминаний @ник — без firebase-импортов, для юнит-тестов.
 * Правило ника совпадает с src/lib/utils/username.ts и функциями checkUsername.
 * Вкручивание в sendMessage (общий чат) и триггер сообщений групп, резолв ник→uid
 * и пуши — отдельно (ждёт прямого слова Ориона); здесь только парсинг текста.
 */

/** Запретные подстроки ника (регистронезависимо) — такие ники не регистрируются. */
const RESERVED = [
  "admin", "moderator", "system", "root", "support", "protomap", "owner", "dev", "bot",
];

/** @ник: 4–20 [a-zA-Z0-9_], с границами слева и справа (иначе @ + длинное слово
 *  дало бы ник из первых 20 символов и задело живого человека — уточнение Android). */
const MENTION_RE = /(?<![a-zA-Z0-9_])@([a-zA-Z0-9_]{4,20})(?![a-zA-Z0-9_])/g;

/** Не больше упоминаний на сообщение. */
export const MAX_MENTIONS = 5;

function isReserved(nick: string): boolean {
  const l = nick.toLowerCase();
  return RESERVED.some((w) => l.includes(w));
}

/**
 * Убираем спойлеры ||...|| и инлайн-код `...`, чтобы @ник внутри них не считался
 * упоминанием (как делает приложение). Ссылки — отдельная сверка с клиентом.
 * @param {string} text исходный текст
 * @return {string} текст без спойлеров и инлайн-кода
 */
function stripNoMentionZones(text: string): string {
  return text
    .replace(/\|\|[^|\n]*?\|\|/g, " ")
    .replace(/`[^`\n]*?`/g, " ");
}

/**
 * Список ников-упоминаний: до MAX_MENTIONS, без дублей (по точному нику — важно
 * для резолва по username), без запретных, без зон спойлера/кода.
 * Себя и несуществующих отсекает уже резолвер (отдельно).
 * @param {unknown} text текст сообщения
 * @return {string[]} ники без @
 */
export function parseMentions(text: unknown): string[] {
  if (typeof text !== "string" || !text) return [];
  const cleaned = stripNoMentionZones(text);
  const out: string[] = [];
  const seen = new Set<string>();
  MENTION_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MENTION_RE.exec(cleaned)) !== null) {
    const nick = m[1];
    if (isReserved(nick) || seen.has(nick)) continue;
    seen.add(nick);
    out.push(nick);
    if (out.length >= MAX_MENTIONS) break;
  }
  return out;
}
