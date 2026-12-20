import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { deckText } from "@/lib/server/deck-text";

const bytes = (text: string) => new TextEncoder().encode(text);

test("notes in plain text and Markdown are read as they are", async () => {
  assert.equal(await deckText(bytes("  Renewal: hold the price.\n"), "decks/u1/notes.txt"), "Renewal: hold the price.");
  assert.equal(await deckText(bytes("# Q3\n- Growth 12%"), "decks/u1/NOTES.MD"), "# Q3\n- Growth 12%");
});

test("a PowerPoint deck is read slide by slide, in slide order", async () => {
  const zip = new JSZip();
  const slide = (words: string[]) => `<p:sld>${words.map((w) => `<a:t>${w}</a:t>`).join("")}</p:sld>`;
  // Added out of order, and slide 10 must come after slide 2.
  zip.file("ppt/slides/slide10.xml", slide(["Ask:", "approve the budget"]));
  zip.file("ppt/slides/slide2.xml", slide(["Churn", "fell to 3%"]));
  zip.file("ppt/slides/slide1.xml", slide(["Q3 review", "R&amp;D &lt;plan&gt;"]));
  zip.file("ppt/notesSlides/notesSlide1.xml", slide(["speaker notes are not slides"]));
  const text = await deckText(await zip.generateAsync({ type: "uint8array" }), "decks/u1/deck.pptx");
  assert.equal(
    text,
    "--- Slide 1 ---\nQ3 review R&D <plan>\n\n--- Slide 2 ---\nChurn fell to 3%\n\n--- Slide 3 ---\nAsk: approve the budget",
  );
});

test("a Word document is read one line for each paragraph", async () => {
  const zip = new JSZip();
  zip.file(
    "word/document.xml",
    '<w:body><w:p><w:r><w:t>Hold the </w:t></w:r><w:r><w:t xml:space="preserve">price.</w:t></w:r></w:p><w:p></w:p><w:p><w:r><w:t>Offer a 2 year term.</w:t></w:r></w:p></w:body>',
  );
  const text = await deckText(await zip.generateAsync({ type: "uint8array" }), "decks/u1/notes.docx");
  assert.equal(text, "Hold the price.\nOffer a 2 year term.");
});

test("a very long file is shortened, and says so", async () => {
  const text = await deckText(bytes("a".repeat(70_000)), "decks/u1/long.txt");
  assert.equal(text.length, 60_000 + "\n[Deck text shortened]".length);
  assert.ok(text.endsWith("[Deck text shortened]"));
});

test("a file type we cannot read is refused with a clear message", async () => {
  await assert.rejects(deckText(bytes("MZ"), "decks/u1/setup.exe"), /Unsupported file type/);
});

test("a file that is not a real deck fails, it does not return rubbish", async () => {
  await assert.rejects(deckText(bytes("this is not a zip file"), "decks/u1/broken.pptx"));
});
