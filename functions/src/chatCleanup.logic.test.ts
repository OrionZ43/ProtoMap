import {describe, it, expect} from "vitest";
import {
  computeCleanup,
  parseStoragePath,
  GROUP_CLEAR_FIELDS,
} from "./chatCleanup.logic";

const B = "https://firebasestorage.googleapis.com/v0/b/protomap-1e1db.firebasestorage.app/o/";

describe("parseStoragePath", () => {
  it("декодирует путь лички из download-URL", () => {
    expect(parseStoragePath(`${B}chat_media%2Fa_b%2Fimage%2Fmsg1.jpg?alt=media&token=x`))
      .toBe("chat_media/a_b/image/msg1.jpg");
  });

  it("путь группы с topicId и расширением m4a", () => {
    expect(parseStoragePath(`${B}group_media%2Fg1%2Ft1%2Fvoice%2Fm9.m4a?alt=media`))
      .toBe("group_media/g1/t1/voice/m9.m4a");
  });

  it("не-URL, пусто, data-URI и число → null", () => {
    expect(parseStoragePath(null)).toBeNull();
    expect(parseStoragePath("")).toBeNull();
    expect(parseStoragePath("data:image/png;base64,AAAA")).toBeNull();
    expect(parseStoragePath(123)).toBeNull();
  });
});

describe("computeCleanup", () => {
  const url = `${B}chat_media%2Fa_b%2Fimage%2Fm1.jpg?alt=media`;

  it("личка: переход в удалено → удалить файл, поля не трогаем", () => {
    const p = computeCleanup(
      {is_deleted: false, media_url: url},
      {is_deleted: true, media_url: null},
      "dm",
    );
    expect(p.act).toBe(true);
    expect(p.filePath).toBe("chat_media/a_b/image/m1.jpg");
    expect(p.clearFields).toEqual([]);
  });

  it("группа: переход в удалено → удалить файл И очистить поля", () => {
    const p = computeCleanup(
      {is_deleted: false, media_url: url},
      {is_deleted: true, media_url: url},
      "group",
    );
    expect(p.act).toBe(true);
    expect(p.filePath).toBe("chat_media/a_b/image/m1.jpg");
    expect(p.clearFields).toEqual([...GROUP_CLEAR_FIELDS]);
  });

  it("уже было удалено (true→true) → act=false (защита от рекурсии)", () => {
    expect(computeCleanup({is_deleted: true}, {is_deleted: true}, "group").act)
      .toBe(false);
  });

  it("обычная правка/реакция (false→false) → act=false", () => {
    expect(computeCleanup({is_deleted: false}, {is_deleted: false}, "dm").act)
      .toBe(false);
  });

  it("снятие флага (true→false) → act=false", () => {
    expect(computeCleanup({is_deleted: true}, {is_deleted: false}, "dm").act)
      .toBe(false);
  });

  it("текст без файла: act=true, filePath=null, поля группы чистим", () => {
    const p = computeCleanup({is_deleted: false}, {is_deleted: true}, "group");
    expect(p.act).toBe(true);
    expect(p.filePath).toBeNull();
    expect(p.clearFields.length).toBeGreaterThan(0);
  });

  it("набор полей группы включает reply_to_* и camelCase стикера", () => {
    expect([...GROUP_CLEAR_FIELDS]).toEqual([
      "text", "edited_text", "media_url",
      "stickerPackId", "stickerId",
      "reply_to_id", "reply_to_text", "reply_to_type", "reply_to_username",
    ]);
  });
});
