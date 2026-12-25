import { describe, expect, it } from "vitest";
import { parseTodos, splitTodos } from "./todos";

describe("parseTodos", () => {
  it("reads a pasted list, one todo per line, without numbers and bullets", () => {
    expect(parseTodos("1 Køb maling\n2 hylde\r\n3. ny pære\n\n4.  ring   til skolen ")).toEqual(["Køb maling", "hylde", "ny pære", "ring til skolen"]);
    expect(parseTodos("- a\n* b\n• c")).toEqual(["a", "b", "c"]);
  });

  it("keeps numbers that belong to the todo", () => {
    expect(parseTodos("7 æbler")).toEqual(["7 æbler"]);
    expect(parseTodos("2 liter mælk\n6 æg")).toEqual(["2 liter mælk", "6 æg"]);
    expect(parseTodos(" \n ")).toEqual([]);
  });
});

it("splits open and finished todos, latest finished first", () => {
  const todo = (id: string, doneAt: string | null) => ({ id, text: id, createdAt: "", doneAt });
  const { open, done } = splitTodos([todo("a", null), todo("b", "2026-01-01"), todo("c", "2026-01-02"), todo("d", null)]);
  expect([open.map((x) => x.id), done.map((x) => x.id)]).toEqual([["a", "d"], ["c", "b"]]);
});
