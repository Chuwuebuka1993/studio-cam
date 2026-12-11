export const MEDIA_ROOM_ID_RE = /^[a-f0-9]{24}$/;
export const DEFAULT_MEDIA_CAMERAS = 6;
export const MAX_MEDIA_CAMERAS = 12;
export const MEDIA_ROOM_TTL_MS = 6 * 60 * 60 * 1000;

export function isMediaRoomId(value) {
  return typeof value === "string" && MEDIA_ROOM_ID_RE.test(value);
}

export function normalizeMediaCapacity(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_MEDIA_CAMERAS;
  const requested = Number(value);
  if (!Number.isFinite(requested)) return DEFAULT_MEDIA_CAMERAS;
  return Math.max(1, Math.min(MAX_MEDIA_CAMERAS, Math.floor(requested)));
}

export function normalizeCameraName(value) {
  if (typeof value !== "string") return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40);
  return clean || null;
}

export function setMediaCameraConnected(room, cameraId, connected) {
  if (!room || !Array.isArray(room.cameras)) return false;
  const camera = room.cameras.find(item => item.cameraId === cameraId);
  if (!camera) return false;
  camera.connected = Boolean(connected);
  return true;
}

export function removeMediaCameraAssignment(room, cameraId) {
  if (!room || !Array.isArray(room.cameras)) return false;
  const before = room.cameras.length;
  room.cameras = room.cameras.filter(item => item.cameraId !== cameraId);
  return room.cameras.length !== before;
}

export function parseMediaSignal(raw) {
  if (typeof raw !== "string" || raw.length > 256_000) return null;
  try {
    const message = JSON.parse(raw);
    if (!message || typeof message !== "object" || typeof message.type !== "string") return null;
    const allowed = new Set(["camera-ready", "offer", "answer", "ice", "camera-left", "kick"]);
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


export function buildMediaInviteUrl(appOrigin, { roomId, role, token, cameraId, serverOrigin }) {
  if (!isMediaRoomId(roomId)) throw new TypeError("Invalid media room ID");
  if (!["controller", "camera"].includes(role)) throw new TypeError("Invalid media invite role");
  if (typeof token !== "string" || token.length < 20) throw new TypeError("Invalid media invite token");
  const url = new URL(appOrigin);
  if (url.protocol !== "https:") throw new TypeError("Media app URL must use HTTPS");
  url.pathname = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
  url.searchParams.set(role === "controller" ? "mediaControl" : "mediaCamera", roomId);
  if (role === "camera") {
    if (typeof cameraId !== "string" || !/^[a-f0-9]{16}$/.test(cameraId)) throw new TypeError("Invalid camera ID");
    url.searchParams.set("cameraId", cameraId);
  }
  const server = new URL(serverOrigin);
  if (server.protocol !== "https:") throw new TypeError("Media session service URL must use HTTPS");
  const fragment = new URLSearchParams();
  fragment.set(role === "controller" ? "controlKey" : "cameraKey", token);
  fragment.set("server", server.origin);
  url.hash = fragment.toString();
  return url.toString();
}


export function isMediaSignalAllowedForRole(message, role) {
  if (!message || !["controller", "camera"].includes(role)) return false;
  if (role === "controller") return ["kick", "offer", "ice"].includes(message.type);
  return ["answer", "ice", "camera-left"].includes(message.type);
}
