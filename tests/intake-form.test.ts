import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanQuestions, MAX_OPTIONS, MAX_QUESTIONS, type IntakeQuestion } from "@/lib/intake-form";

const q = (over: Partial<IntakeQuestion>): IntakeQuestion => ({
  id: "who",
  prompt: "Who is in the room?",
  kind: "single",
  options: ["The CFO", "The board"],
  allowOther: true,
  placeholder: "",
  ...over,
});

test("a good question passes through unchanged", () => {
  assert.deepEqual(cleanQuestions([q({})]), [q({})]);
});

test("at most three questions reach the page", () => {
  const many = Array.from({ length: 6 }, (_, i) => q({ id: `q${i}` }));
  assert.equal(cleanQuestions(many).length, MAX_QUESTIONS);
});

test("a control the page does not have is dropped", () => {
  const odd = q({ kind: "slider" as IntakeQuestion["kind"] });
  assert.deepEqual(cleanQuestions([odd]), []);
});

test("a question with no prompt is dropped", () => {
  assert.deepEqual(cleanQuestions([q({ prompt: "   " })]), []);
});

test("catch-all options are removed: the page has its own box and Skip button", () => {
  const [out] = cleanQuestions([q({ options: ["The CFO", "Other", "Not sure", "none", "The board"] })]);
  assert.deepEqual(out.options, ["The CFO", "The board"]);
});

test("repeated options are merged, and there are five at most", () => {
  const [out] = cleanQuestions([q({ options: ["A", "A", "B", "C", "D", "E", "F", "G"] })]);
  assert.deepEqual(out.options, ["A", "B", "C", "D", "E"]);
  assert.equal(out.options.length, MAX_OPTIONS);
});

test("a choice question with no usable options becomes a text question", () => {
  const [out] = cleanQuestions([q({ kind: "multi", options: ["Other", ""] })]);
  assert.equal(out.kind, "text");
  assert.deepEqual(out.options, []);
  assert.equal(out.allowOther, false);
});

test("ids are safe for the page and unique", () => {
  const out = cleanQuestions([q({ id: "who is <b>here</b>" }), q({ id: "same" }), q({ id: "same" })]);
  assert.equal(out[0].id, "whoisbhereb");
  assert.notEqual(out[1].id, out[2].id);
});

test("long text from the model is cut to the page's limits", () => {
  const [out] = cleanQuestions([q({ prompt: "x".repeat(500), placeholder: "y".repeat(500), options: ["z".repeat(500), "ok"] })]);
  assert.equal(out.prompt.length, 140);
  assert.equal(out.placeholder.length, 80);
  assert.equal(out.options[0].length, 80);
});
