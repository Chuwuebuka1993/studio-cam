export const MEETING_ID_RE = /^[a-f0-9]{24}$/;
export const MAX_MEETING_PARTICIPANTS = 4;
export const MEETING_TTL_MS = 3 * 60 * 60 * 1000;

export function isMeetingId(value) {
  return typeof value === "string" && MEETING_ID_RE.test(value);
}

export function normalizeMeetingCapacity(value) {
  const requested = Number(value);
  if (!Number.isFinite(requested)) return MAX_MEETING_PARTICIPANTS;
  return Math.max(2, Math.min(MAX_MEETING_PARTICIPANTS, Math.floor(requested)));
}

export function normalizeDisplayName(value) {
  if (typeof value !== "string") return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40);
  return clean || null;
}

export function parseMeetingMessage(raw) {
  if (typeof raw !== "string" || raw.length > 256_000) return null;
  try {
    const message = JSON.parse(raw);
    if (!message || typeof message !== "object" || typeof message.type !== "string") return null;
    const allowed = new Set(["admit", "reject", "kick", "offer", "answer", "ice", "leave", "mute-state"]);
    if (!allowed.has(message.type)) return null;
    if (["admit", "reject", "kick", "offer", "answer", "ice", "mute-state"].includes(message.type) &&
        (typeof message.to !== "string" || message.to.length > 80)) return null;
    if (["offer", "answer"].includes(message.type) &&
        (typeof message.sdp !== "string" || message.sdp.length > 200_000)) return null;
    if (message.type === "ice" &&
        (!message.candidate || typeof message.candidate !== "object")) return null;
    if (message.type === "mute-state" &&
        (typeof message.audio !== "boolean" || typeof message.video !== "boolean")) return null;
    return message;
  } catch {
    return null;
  }
}


export function buildMeetingInviteUrl(appOrigin, { meetingId, inviteToken, serverOrigin }) {
  if (!isMeetingId(meetingId)) throw new TypeError("Invalid meeting ID");
  if (typeof inviteToken !== "string" || inviteToken.length < 20) throw new TypeError("Invalid meeting invite token");
  const app = new URL(appOrigin);
  const server = new URL(serverOrigin);
  if (app.protocol !== "https:" || server.protocol !== "https:") throw new TypeError("Meeting URLs must use HTTPS");
  app.searchParams.set("meeting", meetingId);
  app.searchParams.set("server", server.origin);
  app.hash = new URLSearchParams({ invite: inviteToken }).toString();
  return app.toString();
}
