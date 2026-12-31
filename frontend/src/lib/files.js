// Papers are kept as PDF or photo files, up to 5 MB each. The API checks the same rules again,
// by looking inside the file; checking here first saves a slow upload that would be refused.

const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_MB = 5;

// For <input type="file" accept={FILE_ACCEPT}>: what the phone's or computer's file picker offers
export const FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
export const FILE_RULES = `PDF or photo, up to ${MAX_MB} MB`;

// A sentence saying what is wrong with the file, or "" when it can be sent.
export function fileProblem(file) {
  if (!FILE_TYPES.includes(file.type)) return `“${file.name}” can't be added. Pick a PDF, JPG, PNG or WebP file.`;
  if (file.size > MAX_MB * 1024 * 1024) return `“${file.name}” is ${fileSize(file.size)}. The most is ${MAX_MB} MB: scan it at a lower quality, or split it.`;
  if (file.size === 0) return `“${file.name}” is empty.`;
  return "";
}

// 183500 -> "179 KB", 2400000 -> "2.3 MB"
export function fileSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// "Ground floor plan.final.pdf" -> "Ground floor plan.final" (a first name for the paper)
export function nameWithoutType(fileName) {
  return fileName.replace(/\.[^.]+$/, "");
}
