import {describe, it, expect} from "vitest";
import {
  isChatParticipant,
  forwardPreview,
  buildForwardedFrom,
  buildForwardDestPath,
  buildForwardedMessage,
} from "./forward.logic";

describe("isChatParticipant", () => {
  it("участник и не участник", () => {
    expect(isChatParticipant("alice_bob", "alice")).toBe(true);
    expect(isChatParticipant("alice_bob", "bob")).toBe(true);
    expect(isChatParticipant("alice_bob", "carol")).toBe(false);
  });
  it("кривой id", () => {
    expect(isChatParticipant("", "alice")).toBe(false);
    expect(isChatParticipant("noundersore", "alice")).toBe(false);
  });
});

describe("forwardPreview — как previewFor", () => {
  it("медиа и стикер", () => {
    expect(forwardPreview("IMAGE", "")).toBe("📷 Изображение");
    expect(forwardPreview("image", "")).toBe("📷 Изображение");
    expect(forwardPreview("VOICE", "")).toBe("🎙 Голосовое");
    expect(forwardPreview("STICKER", "")).toBe("🌟 Стикер");
  });
  it("текст и маскировка спойлера", () => {
    expect(forwardPreview("TEXT", "привет")).toBe("привет");
    expect(forwardPreview("TEXT", "тайна ||секрет|| тут")).toBe("тайна ░░░ тут");
  });
});

describe("buildForwardedFrom", () => {
  it("собирает пометку", () => {
    expect(buildForwardedFrom({author_uid: "u1", author_username: "Ник"}, "u1_u2", "m5"))
      .toEqual({author_uid: "u1", author_username: "Ник", chatId: "u1_u2", message_id: "m5"});
  });
  it("без автора — безопасные дефолты", () => {
    const r = buildForwardedFrom({}, "a_b", "m1");
    expect(r.author_uid).toBe("");
    expect(r.author_username).toBe("unknown");
  });
});

describe("buildForwardDestPath", () => {
  it("картинка: тип и расширение сохраняются, чат и id меняются", () => {
    expect(buildForwardDestPath("chat_media/a_b/image/m1.jpg", "c_d", "mNew"))
      .toBe("chat_media/c_d/image/mNew.jpg");
  });
  it("голосовое m4a", () => {
    expect(buildForwardDestPath("chat_media/a_b/voice/m2.m4a", "c_d", "mNew"))
      .toBe("chat_media/c_d/voice/mNew.m4a");
  });
  it("не chat_media или null → null", () => {
    expect(buildForwardDestPath(null, "c_d", "mNew")).toBeNull();
    expect(buildForwardDestPath("group_media/g/t/voice/m.m4a", "c_d", "mNew")).toBeNull();
    expect(buildForwardDestPath("chat_media/a_b", "c_d", "mNew")).toBeNull();
  });
});

describe("buildForwardedMessage", () => {
  const ff = {author_uid: "u1", author_username: "Ник", chatId: "u1_u2", message_id: "m5"};

  it("копирует текст/тип/стикер, автор = пересылающий, album_id НЕ копируется", () => {
    const src = {
      text: "сообщение", type: "TEXT", sticker_pack_id: null, sticker_id: null,
      author_uid: "u1", author_username: "Ник", album_id: "ALB1", reactions: {x: "🔥"},
    };
    const m = buildForwardedMessage(src, "me", "Я", ff);
    expect(m.author_uid).toBe("me");
    expect(m.author_username).toBe("Я");
    expect(m.text).toBe("сообщение");
    expect(m.type).toBe("TEXT");
    expect(m.is_deleted).toBe(false);
    expect(m.reactions).toEqual({});
    expect(m.read_by).toEqual({});
    expect(m.replyTo).toBeNull();
    expect(m.forwarded_from).toEqual(ff);
    expect("album_id" in m).toBe(false); // альбом не склеиваем у получателя
    expect("media_url" in m).toBe(false); // media_url ставит функция после копии
  });

  it("стикер переносит pack/id", () => {
    const m = buildForwardedMessage(
      {type: "STICKER", sticker_pack_id: "p1", sticker_id: "3"}, "me", "Я", ff);
    expect(m.type).toBe("STICKER");
    expect(m.sticker_pack_id).toBe("p1");
    expect(m.sticker_id).toBe("3");
  });
});
