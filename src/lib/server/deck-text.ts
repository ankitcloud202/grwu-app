import { extractText, getDocumentProxy } from "unpdf";
import JSZip from "jszip";

const MAX_CHARS = 60_000;

/** Plain text from a PDF or PPTX deck, slide by slide, trimmed to a size that fits the prompt. */
export async function deckText(bytes: Uint8Array, key: string): Promise<string> {
  const lower = key.toLowerCase();
  let text = "";
  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(bytes);
    const { text: pages } = await extractText(pdf, { mergePages: false });
    text = (pages as string[]).map((p, i) => `--- Slide/page ${i + 1} ---\n${p.trim()}`).join("\n\n");
  } else if (lower.endsWith(".pptx")) {
    const zip = await JSZip.loadAsync(bytes);
    const slides = Object.keys(zip.files)
      .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
    const parts: string[] = [];
    for (const [i, f] of slides.entries()) {
      const xml = await zip.files[f].async("string");
      const words = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
      parts.push(`--- Slide ${i + 1} ---\n${decode(words.join(" "))}`);
    }
    text = parts.join("\n\n");
  } else {
    throw new Error("Unsupported deck type. Use PDF or PPTX.");
  }
  return text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}\n[Deck text shortened]` : text;
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
