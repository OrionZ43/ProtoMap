import {describe, it, expect} from "vitest";
import {parseMentions, MAX_MENTIONS} from "./mentions.logic";

describe("parseMentions", () => {
  it("обычное упоминание", () => {
    expect(parseMentions("привет @john_doe как дела")).toEqual(["john_doe"]);
  });

  it("левая граница: email@john не упоминание", () => {
    expect(parseMentions("пиши на me@john_doe")).toEqual([]);
  });

  it("правая граница: @ + длинное слово (>20) не ловит первые 20", () => {
    expect(parseMentions("@" + "a".repeat(25))).toEqual([]);
  });

  it("ровно 20 символов с границей — ок", () => {
    const nick = "a".repeat(20);
    expect(parseMentions(`@${nick} конец`)).toEqual([nick]);
  });

  it("короткий ник (<4) не считается", () => {
    expect(parseMentions("@abc тест")).toEqual([]);
  });

  it("запретные подстроки отсекаются, живой проходит", () => {
    expect(parseMentions("@admin123 @moderator и @realuser")).toEqual(["realuser"]);
  });

  it("дубли убираются", () => {
    expect(parseMentions("@john и снова @john")).toEqual(["john"]);
  });

  it("не больше лимита", () => {
    const text = Array.from({length: 8}, (_, i) => `@user${i}`).join(" ");
    expect(parseMentions(text).length).toBe(MAX_MENTIONS);
  });

  it("спойлер и инлайн-код не считаются", () => {
    expect(parseMentions("||@secret1|| и `@coder1` но @realuser")).toEqual(["realuser"]);
  });

  it("не строка — пусто", () => {
    expect(parseMentions(null)).toEqual([]);
    expect(parseMentions(123)).toEqual([]);
    expect(parseMentions("")).toEqual([]);
  });
});
