/** What applicants can upload. Checked in the browser and again on the server. */

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  txt: "text/plain",
  md: "text/plain",
  csv: "text/csv",
};

export const extensionOf = (name: string) =>
  name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";

/** Why a file can't be accepted, in words for the applicant. Null when it can. */
export function fileProblem(name: string, size: number): string | null {
  if (!Object.hasOwn(FILE_TYPES, extensionOf(name)))
    return `We can't take ${name}. Please use PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), PNG, JPG or text.`;
  if (size === 0) return `${name} is empty.`;
  if (size > MAX_FILE_BYTES) return `${name} is larger than 20 MB.`;
  return null;
}
