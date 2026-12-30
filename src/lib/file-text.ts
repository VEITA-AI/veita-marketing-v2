import "server-only";
import { strFromU8, unzipSync } from "fflate";

/** Word, PowerPoint and Excel files are zip archives of XML. */
const OFFICE = new Set(["docx", "pptx", "xlsx"]);
const TEXT = new Set(["txt", "md", "csv"]);
/** Most XML we will unpack from one file, so a small file can't fill memory. */
const MAX_UNPACKED = 60 * 1024 * 1024;

const startsWith = (data: Uint8Array, bytes: number[]) =>
  bytes.every((b, i) => data[i] === b);

/** Whether the content is what the file's extension says it is. */
export function contentMatches(ext: string, data: Uint8Array): boolean {
  if (ext === "pdf")
    return Buffer.from(data.subarray(0, 1024)).includes("%PDF-");
  if (ext === "png") return startsWith(data, [0x89, 0x50, 0x4e, 0x47]);
  if (ext === "jpg" || ext === "jpeg")
    return startsWith(data, [0xff, 0xd8, 0xff]);
  if (OFFICE.has(ext)) return startsWith(data, [0x50, 0x4b, 0x03, 0x04]);
  // Text: a zero byte in the first stretch means it is something else.
  return TEXT.has(ext) && !data.subarray(0, 4096).includes(0);
}

/** The words in a text or Office file. Null for PDFs and images. */
export function extractText(ext: string, data: Uint8Array): string | null {
  if (TEXT.has(ext)) return new TextDecoder().decode(data);
  if (!OFFICE.has(ext)) return null;

  const wanted =
    ext === "docx"
      ? /^word\/(document|footnotes)\.xml$/
      : ext === "pptx"
        ? /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/
        : /^xl\/(workbook|sharedStrings|worksheets\/sheet\d+)\.xml$/;
  let unpacked = 0;
  const parts = unzipSync(data, {
    filter: (f) => {
      if (!wanted.test(f.name)) return false;
      unpacked += f.originalSize;
      if (unpacked > MAX_UNPACKED) throw new Error("Too large once unpacked.");
      return true;
    },
  });
  const names = Object.keys(parts).sort((a, b) =>
    a.localeCompare(b, "en", { numeric: true }),
  );
  const xml = (name: string) => (parts[name] ? strFromU8(parts[name]) : "");

  if (ext === "xlsx") return sheets(names, xml);
  if (ext === "docx") return names.map((n) => paragraphs(xml(n))).join("\n\n");
  return names
    .map((n) => {
      const number = n.match(/(\d+)\.xml$/)![1];
      const label = n.includes("notes") ? "Speaker notes" : "Slide";
      return `[${label} ${number}]\n${paragraphs(xml(n))}`;
    })
    .join("\n\n");
}

const ENTITIES: Record<string, string> = {
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  amp: "&",
};
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code] ?? whole;
    const n = /^#x/i.test(code)
      ? parseInt(code.slice(2), 16)
      : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });

/** Text runs, w:t in Word and a:t in PowerPoint, one line per paragraph. */
const paragraphs = (xml: string) =>
  xml
    .split(/<\/(?:w|a):p>/)
    .map((p) =>
      [...p.matchAll(/<(?:w|a):t(?:\s[^>]*)?>([^<]*)</g)]
        .map((m) => decode(m[1]))
        .join(""),
    )
    .filter((line) => line.trim())
    .join("\n");

const plainText = (xml: string) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)</g)]
    .map((m) => decode(m[1]))
    .join("");

/** Each sheet as "A1: value" cells, one line per row. */
function sheets(names: string[], xml: (name: string) => string): string {
  const shared = [
    ...xml("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g),
  ].map((m) => plainText(m[1]));
  const titles = [
    ...xml("xl/workbook.xml").matchAll(/<sheet\s[^>]*?name="([^"]*)"/g),
  ].map((m) => decode(m[1]));

  const body = names
    .filter((n) => n.startsWith("xl/worksheets/"))
    .map((n) => {
      const rows = [...xml(n).matchAll(/<row[\s>][\s\S]*?<\/row>/g)]
        .map(([row]) =>
          [...row.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)]
            .map(([, attrs, inner = ""]) => {
              const ref = attrs.match(/\br="([^"]+)"/)?.[1] ?? "";
              const type = attrs.match(/\bt="([^"]+)"/)?.[1];
              const raw = inner.match(/<v>([^<]*)</)?.[1];
              const value =
                type === "s"
                  ? shared[Number(raw)]
                  : type === "inlineStr"
                    ? plainText(inner)
                    : raw && decode(raw);
              return value ? `${ref}: ${value}` : "";
            })
            .filter(Boolean)
            .join(" | "),
        )
        .filter(Boolean);
      return `[${n.match(/sheet\d+/)![0]}]\n${rows.join("\n")}`;
    });
  // Sheet files aren't always numbered in tab order, so tabs are listed apart.
  return [`Tabs: ${titles.join(", ")}`, ...body].join("\n\n");
}
