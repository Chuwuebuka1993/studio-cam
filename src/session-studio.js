export const SESSION_STAGES = Object.freeze(["people", "presentation", "screen", "live-camera", "tools"]);
export const SESSION_PURPOSES = Object.freeze([
  "Meeting", "Learning & Training", "Live Programme",
  "Presentation", "Election & Assembly", "Incident Coordination"
]);

export function canPresentMediaFeed({ role, authorised, available } = {}) {
  return role === "host" && authorised === true && available === true;
}

export function classifySessionAsset(file) {
  if (!file || typeof file.name !== "string" || typeof file.type !== "string") return null;
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" && name.endsWith(".pdf")) return "pdf";
  if (file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation" && name.endsWith(".pptx")) return "powerpoint";
  if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && name.endsWith(".docx")) return "document";
  if (["image/png", "image/jpeg", "image/webp"].includes(file.type) &&
      /\.(png|jpe?g|webp)$/.test(name)) return "image";
  return null;
}
