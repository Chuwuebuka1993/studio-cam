export const ROOM_ID_RE = /^[a-f0-9]{24}$/;
export const MAX_VIEWERS = 6;
export const ROOM_TTL_MS = 6 * 60 * 60 * 1000;

export function isRoomId(value) {
  return typeof value === "string" && ROOM_ID_RE.test(value);
}

export function isAllowedOrigin(origin, configuredOrigin) {
  if (!origin || !configuredOrigin) return false;
  try {
    const actual = new URL(origin);
    const allowed = new URL(configuredOrigin);
    return actual.origin === allowed.origin && actual.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseSignalMessage(raw) {
  if (typeof raw !== "string" || raw.length > 256_000) return null;
  try {
    const message = JSON.parse(raw);
    if (!message || typeof message !== "object" || typeof message.type !== "string") return null;
    const allowed = new Set(["viewer-ready", "offer", "answer", "ice", "kick", "session-ended"]);
    if (!allowed.has(message.type)) return null;
    if (["offer", "answer", "ice", "kick"].includes(message.type) &&
        (typeof message.to !== "string" || message.to.length > 80)) return null;
    if (["offer", "answer"].includes(message.type) &&
        (typeof message.sdp !== "string" || message.sdp.length > 200_000)) return null;
    if (message.type === "ice" &&
        (!message.candidate || typeof message.candidate !== "object")) return null;
    return message;
  } catch {
    return null;
  }
}
