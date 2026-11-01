import {describe, it, expect} from "vitest";
import {tallyVotes} from "./polls.logic";

describe("tallyVotes", () => {
  it("пусто", () => {
    expect(tallyVotes([])).toEqual({counts: {}, total: 0});
  });

  it("одиночный выбор: a,b,a", () => {
    expect(tallyVotes([{optionIds: ["a"]}, {optionIds: ["b"]}, {optionIds: ["a"]}]))
      .toEqual({counts: {a: 2, b: 1}, total: 3});
  });

  it("множественный: [a,b] и [a] → total = проголосовавшие (2), не голоса", () => {
    expect(tallyVotes([{optionIds: ["a", "b"]}, {optionIds: ["a"]}]))
      .toEqual({counts: {a: 2, b: 1}, total: 2});
  });

  it("пустой голос не считается в total", () => {
    expect(tallyVotes([{optionIds: []}, {optionIds: ["a"]}, {}]))
      .toEqual({counts: {a: 1}, total: 1});
  });

  it("дубликат варианта в одном голосе — один раз", () => {
    expect(tallyVotes([{optionIds: ["a", "a", "b"]}]))
      .toEqual({counts: {a: 1, b: 1}, total: 1});
  });

  it("не-строки в optionIds отфильтрованы", () => {
    expect(tallyVotes([{optionIds: ["a", 5, null, ""]}]))
      .toEqual({counts: {a: 1}, total: 1});
  });
});
