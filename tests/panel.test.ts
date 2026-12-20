import { test } from "node:test";
import assert from "node:assert/strict";
import { audienceOf, MAX_PANEL, pickVoice, VOICE_IDS, type PanelMember, type VoiceId } from "@/lib/panel";

test("the voice asked for is used when it is free", () => {
  const used = new Set<VoiceId>();
  assert.equal(pickVoice("amy", used), "amy");
  assert.ok(used.has("amy"));
});

test("two people never share a voice: the second gets one that sounds alike", () => {
  const used = new Set<VoiceId>();
  pickVoice("matthew", used);
  // The other masculine voice.
  assert.equal(pickVoice("matthew", used), "arjun");
});

test("a voice the model invented falls back to a free one", () => {
  const used = new Set<VoiceId>();
  const voice = pickVoice("darth", used);
  assert.ok(VOICE_IDS.includes(voice));
});

test("every person in a full room has a different voice", () => {
  const used = new Set<VoiceId>();
  const voices = ["tiffany", "tiffany", "tiffany"].map((v) => pickVoice(v, used));
  assert.equal(new Set(voices).size, 3);
});

test("the audience is the lead first, then the panel, with stable ids", () => {
  const member = (name: string): PanelMember => ({ name, role: "Investor", voice: "amy", focus: "", prompt: "" });
  const people = audienceOf({ personaName: "Dana", personaRole: "CFO", panel: [member("Tom"), member("Priya"), member("Extra")] });
  assert.deepEqual(people.map((p) => p.id), ["p1", "p2", "p3"]);
  assert.deepEqual(people.map((p) => p.name), ["Dana", "Tom", "Priya"]);
  assert.equal(people.length, 1 + MAX_PANEL);
});

test("a plan made before panels existed still has an audience of one", () => {
  assert.deepEqual(audienceOf({ personaName: "Dana", personaRole: "CFO" }), [{ id: "p1", name: "Dana", role: "CFO" }]);
  assert.equal(audienceOf(null)[0].name, "Your audience");
});
