/** Mirrors career-service. */
export const MAX_CV_BYTES = 2 * 1024 * 1024;

/** Checks before sending, because failed uploads count toward the daily limit. */
export async function checkCv(file: File): Promise<string | null> {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_CV_BYTES) return "This file is larger than 2 MB.";
  const start = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const isPdf = String.fromCharCode(...start) === "%PDF-";
  return isPdf ? null : "Only PDF files are accepted.";
}

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
