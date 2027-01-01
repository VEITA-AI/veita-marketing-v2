/** A file the applicant chose, and how far it has got. */
export type PickedFile = {
  key: string;
  file: File;
  state: "ready" | "uploading" | "reading" | "done" | "failed";
  /** Set once the bytes have arrived, so a retry doesn't send them again. */
  fileId?: string;
};

const FAILED = "That file couldn't be uploaded.";

async function send(method: string, path: string, body: unknown) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error ?? FAILED);
  return data;
}

/** Sends one file to storage, then has it checked and read. */
export async function uploadFile(
  sessionId: string,
  picked: PickedFile,
  onChange: (patch: Partial<PickedFile>) => void
): Promise<void> {
  let { fileId } = picked;
  if (!fileId) {
    onChange({ state: "uploading" });
    const { file } = picked;
    const opened = await send("POST", "/api/files", {
      sessionId,
      name: file.name,
      size: file.size,
    });
    const sent = await fetch(opened.uploadUrl, {
      method: "PUT",
      body: file,
    }).catch(() => null);
    if (!sent?.ok) throw new Error(FAILED);
    fileId = opened.fileId as string;
    onChange({ fileId });
  }
  onChange({ state: "reading" });
  await send("POST", "/api/files/complete", { sessionId, fileId });
  onChange({ state: "done" });
}

/** Deletes what was sent of a file. Throws when it couldn't be removed. */
export async function removeUpload(
  sessionId: string,
  fileId: string
): Promise<void> {
  await send("DELETE", "/api/files", { sessionId, fileId });
}
