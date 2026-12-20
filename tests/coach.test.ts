import { test } from "node:test";
import assert from "node:assert/strict";
import { countFillers, countWords, deliveryMetrics, type SpokenTurn } from "@/lib/coach";

const user = (text: string, startSec: number, endSec: number): SpokenTurn => ({ role: "user", text, startSec, endSec });
const persona = (text: string, startSec: number, endSec: number): SpokenTurn => ({ role: "persona", text, startSec, endSec });

test("filler words are counted, whole words only", () => {
  assert.equal(countFillers("Um, so basically we, you know, grew"), 3);
  assert.equal(countFillers("I like it. Ummm. Actually, uh, yes"), 4);
  // "unlikely" and "human" contain filler letters but are not fillers.
  assert.equal(countFillers("It is unlikely that a human forgets"), 0);
});

test("words are counted across any white space", () => {
  assert.equal(countWords("  revenue grew\n by   twelve percent "), 5);
  assert.equal(countWords(""), 0);
});

test("pace and talk share come from the user's turns only", () => {
  const m = deliveryMetrics({
    durationSec: 120,
    turns: [
      persona("Shall we start with the numbers?", 0, 4),
      user("one two three four five six seven eight nine ten", 5, 35), // 10 words in 30 s
      persona("And the churn?", 36, 40),
      user("um one two three four five six seven eight nine", 41, 71), // 10 words, 1 filler, 30 s
    ],
  });
  assert.equal(m.userSpeakingSec, 60);
  assert.equal(m.wordsPerMinute, 20);
  assert.equal(m.fillersPerMinute, 1);
  assert.equal(m.talkShare, 50);
  assert.equal(m.longestTurnSec, 30);
});

test("a rehearsal where the user said nothing gives zeros, not a division error", () => {
  const m = deliveryMetrics({ durationSec: 0, turns: [persona("Hello?", 0, 2)] });
  assert.deepEqual(m, { wordsPerMinute: 0, fillersPerMinute: 0, userSpeakingSec: 0, talkShare: 0, longestTurnSec: 0 });
});

test("a turn with a bad timestamp never counts as negative time", () => {
  const m = deliveryMetrics({ durationSec: 60, turns: [user("hello there", 30, 10)] });
  assert.equal(m.userSpeakingSec, 0);
  assert.ok(Number.isFinite(m.wordsPerMinute));
});
