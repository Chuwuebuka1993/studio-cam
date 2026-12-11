import { isAllowedOrigin, isRoomId, parseSignalMessage, MAX_VIEWERS, ROOM_TTL_MS } from "./room-protocol.js";
import { isMeetingId, normalizeMeetingCapacity, normalizeDisplayName, parseMeetingMessage, MEETING_TTL_MS } from "./meeting-protocol.js";

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra }
});
const bytesToHex = bytes => [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, "0")).join("");
const randomToken = () => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
};
const hash = async value => bytesToHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const cors = origin => ({
  "access-control-allow-origin": origin,
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-max-age": "86400",
  "vary": "Origin"
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") || "";
    const configured = env.ALLOWED_ORIGIN || "https://chuwuebuka1993.github.io";
    if (request.method === "OPTIONS") {
      if (!isAllowedOrigin(origin, configured)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (!isAllowedOrigin(origin, configured)) return json({ error: "origin_not_allowed" }, 403);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "studio-cam-sessions", mode: "signalling-only" }, 200, cors(origin));
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400, cors(origin)); }
      if (body?.consent !== true) return json({ error: "owner_consent_required" }, 400, cors(origin));
      const roomId = bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
      const ownerToken = randomToken();
      const viewerToken = randomToken();
      const expiresAt = Date.now() + ROOM_TTL_MS;
      const stub = env.ROOMS.get(env.ROOMS.idFromName(roomId));
      const created = await stub.fetch("https://room.internal/_create", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ownerHash: await hash(ownerToken), viewerHash: await hash(viewerToken), expiresAt })
      });
      if (!created.ok) return json({ error: "room_creation_failed" }, 503, cors(origin));
      const appOrigin = (env.APP_ORIGIN || "https://chuwuebuka1993.github.io/studio-cam/").replace(/\/$/, "");
      return json({
        roomId, ownerToken, viewerUrl: appOrigin + "/?watch=" + roomId + "&key=" + viewerToken,
        expiresAt, maxViewers: MAX_VIEWERS
      }, 201, cors(origin));
    }
    if (url.pathname === "/api/meetings" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400, cors(origin)); }
      if (body?.consent !== true) return json({ error: "host_consent_required" }, 400, cors(origin));
      const hostName = normalizeDisplayName(body.hostName) || "Host";
      const meetingName = normalizeDisplayName(body.meetingName) || "Studio Cam Meeting";
      const capacity = normalizeMeetingCapacity(body.capacity);
      const meetingId = bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
      const hostToken = randomToken(), inviteToken = randomToken();
      const expiresAt = Date.now() + MEETING_TTL_MS;
      const stub = env.MEETINGS.get(env.MEETINGS.idFromName(meetingId));
      const created = await stub.fetch("https://meeting.internal/_create", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostHash: await hash(hostToken), inviteHash: await hash(inviteToken), expiresAt, capacity, meetingName, hostName })
      });
      if (!created.ok) return json({ error: "meeting_creation_failed" }, 503, cors(origin));
      const appOrigin = (env.APP_ORIGIN || "https://chuwuebuka1993.github.io/studio-cam").replace(/\/$/, "");
      return json({ meetingId, hostToken, inviteToken, capacity, expiresAt,
        meetingUrl: appOrigin + "/?meeting=" + meetingId + "&invite=" + inviteToken + "&server=" + encodeURIComponent(url.origin)
      }, 201, cors(origin));
    }
    const meetingMatch = url.pathname.match(/^\/api\/meetings\/([a-f0-9]{24})(?:\/ws)?$/);
    if (meetingMatch && isMeetingId(meetingMatch[1])) {
      const meetingId = meetingMatch[1], stub = env.MEETINGS.get(env.MEETINGS.idFromName(meetingId));
      if (url.pathname.endsWith("/ws")) {
        if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return json({ error: "websocket_required" }, 426, cors(origin));
        return stub.fetch(request);
      }
      if (request.method === "DELETE") {
        const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
        if (!token) return json({ error: "host_token_required" }, 401, cors(origin));
        const response = await stub.fetch("https://meeting.internal/_close", { method: "POST", headers: { authorization: "Bearer " + token } });
        return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...cors(origin) } });
      }
      return json({ error: "method_not_allowed" }, 405, cors(origin));
    }
    const match = url.pathname.match(/^\/api\/rooms\/([a-f0-9]{24})(?:\/ws)?$/);
    if (!match || !isRoomId(match[1])) return json({ error: "not_found" }, 404, cors(origin));
    const roomId = match[1];
    const stub = env.ROOMS.get(env.ROOMS.idFromName(roomId));
    if (url.pathname.endsWith("/ws")) {
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return json({ error: "websocket_required" }, 426, cors(origin));
      return stub.fetch(request);
    }
    if (request.method === "DELETE") {
      const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "owner_token_required" }, 401, cors(origin));
      const response = await stub.fetch("https://room.internal/_close", {
        method: "POST", headers: { authorization: "Bearer " + token }
      });
      return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...cors(origin) } });
    }
    return json({ error: "method_not_allowed" }, 405, cors(origin));
  }
};

export class StudioRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/_create" && request.method === "POST") {
      const data = await request.json();
      await this.state.storage.put("room", data);
      return json({ ok: true });
    }
    if (url.pathname === "/_close" && request.method === "POST") {
      const room = await this.state.storage.get("room");
      const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!room || await hash(token) !== room.ownerHash) return json({ error: "unauthorized" }, 401);
      await this.endRoom("owner-ended");
      return json({ ok: true });
    }
    if (url.pathname !== "/api/rooms/ws" && !url.pathname.endsWith("/ws")) return json({ error: "not_found" }, 404);
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return json({ error: "websocket_required" }, 426);
    const room = await this.state.storage.get("room");
    if (!room || room.expiresAt < Date.now()) {
      await this.endRoom("expired");
      return json({ error: "room_expired" }, 410);
    }
    const wsUrl = new URL(request.url);
    const role = wsUrl.searchParams.get("role");
    const token = wsUrl.searchParams.get("token") || "";
    const expected = role === "owner" ? room.ownerHash : role === "viewer" ? room.viewerHash : null;
    if (!expected || await hash(token) !== expected) return json({ error: "unauthorized" }, 401);
    const sockets = [...this.state.getWebSockets()];
    const owners = sockets.filter(s => s.deserializeAttachment()?.role === "owner");
    const viewers = sockets.filter(s => s.deserializeAttachment()?.role === "viewer");
    if (role === "owner" && owners.length) return json({ error: "owner_already_connected" }, 409);
    if (role === "viewer" && viewers.length >= MAX_VIEWERS) return json({ error: "room_full" }, 429);
    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server);
    const peerId = bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
    server.serializeAttachment({ role, peerId });
    if (role === "viewer") this.sendToRole("owner", { type: "viewer-joined", peerId });
    else {
      this.sendToRole("viewer", { type: "owner-connected", peerId });
      for (const viewer of viewers) this.send(server, { type: "viewer-joined", peerId: viewer.deserializeAttachment()?.peerId });
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  send(socket, payload) {
    try { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload)); } catch {}
  }
  sendToRole(role, payload) {
    for (const socket of this.state.getWebSockets()) {
      if (socket.deserializeAttachment()?.role === role) this.send(socket, payload);
    }
  }
  async webSocketMessage(socket, raw) { await this.onMessage(socket, raw); }
  async webSocketClose(socket, code, reason) { await this.onClose(socket); try { if (code >= 1000 && code < 5000 && ![1004,1005,1006,1015].includes(code)) socket.close(code, reason); else socket.close(); } catch {} }
  async webSocketError(socket) { await this.onClose(socket); }
  async onMessage(socket, raw) {
    const sender = socket.deserializeAttachment();
    const message = parseSignalMessage(raw);
    if (!sender || !message) return;
    if (message.type === "session-ended") {
      if (sender.role === "owner") await this.endRoom("owner-ended");
      return;
    }
    if (message.type === "viewer-ready") {
      if (sender.role === "viewer") this.sendToRole("owner", { type: "viewer-ready", peerId: sender.peerId });
      return;
    }
    const target = this.state.getWebSockets().find(s => s.deserializeAttachment()?.peerId === message.to);
    if (!target) return;
    const targetInfo = target.deserializeAttachment();
    if (sender.role === "owner" && targetInfo?.role !== "viewer") return;
    if (sender.role === "viewer" && targetInfo?.role !== "owner") return;
    this.send(target, { ...message, from: sender.peerId });
  }
  async onClose(socket) {
    const info = socket.deserializeAttachment();
    if (!info) return;
    if (info.role === "owner") await this.endRoom("owner-disconnected");
    else this.sendToRole("owner", { type: "viewer-left", peerId: info.peerId });
  }
  async endRoom(reason) {
    const existing = await this.state.storage.get("room");
    if (!existing) return;
    await this.state.storage.delete("room");
    for (const socket of this.state.getWebSockets()) {
      this.send(socket, { type: "session-ended", reason });
      try { socket.close(1000, reason); } catch {}
    }

  }
}


export class StudioMeeting {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/_create" && request.method === "POST") {
      await this.state.storage.put("meeting", await request.json());
      return json({ ok: true });
    }
    if (url.pathname === "/_close" && request.method === "POST") {
      const meeting = await this.state.storage.get("meeting");
      const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!meeting || await hash(token) !== meeting.hostHash) return json({ error: "unauthorized" }, 401);
      await this.endMeeting("host-ended");
      return json({ ok: true });
    }
    if (!url.pathname.endsWith("/ws")) return json({ error: "not_found" }, 404);
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return json({ error: "websocket_required" }, 426);
    const meeting = await this.state.storage.get("meeting");
    if (!meeting || meeting.expiresAt < Date.now()) { await this.endMeeting("expired"); return json({ error: "meeting_expired" }, 410); }
    const role = url.searchParams.get("role"), token = url.searchParams.get("token") || "";
    const expected = role === "host" ? meeting.hostHash : role === "guest" ? meeting.inviteHash : null;
    if (!expected || await hash(token) !== expected) return json({ error: "unauthorized" }, 401);
    const sockets = [...this.state.getWebSockets()];
    const hosts = sockets.filter(s => s.deserializeAttachment()?.role === "host");
    if (role === "host" && hosts.length) return json({ error: "host_already_connected" }, 409);
    if (role === "guest" && !hosts.length) return json({ error: "host_not_connected" }, 409);
    if (role === "guest" && sockets.length >= meeting.capacity) return json({ error: "meeting_full" }, 429);
    const displayName = normalizeDisplayName(url.searchParams.get("name")) || (role === "host" ? meeting.hostName : "Guest");
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server);
    const peerId = bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
    server.serializeAttachment({ role, peerId, displayName, admitted: role === "host" });
    this.send(server, { type: "welcome", peerId, role, meetingName: meeting.meetingName, capacity: meeting.capacity });
    if (role === "guest") this.send(hosts[0], { type: "join-request", peerId, displayName });
    else {
      for (const guest of sockets.filter(s => s.deserializeAttachment()?.role === "guest")) {
        const info = guest.deserializeAttachment();
        this.send(server, { type: "join-request", peerId: info.peerId, displayName: info.displayName });
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  send(socket, payload) {
    try { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload)); } catch {}
  }
  sendAdmitted(payload, exceptPeerId = "") {
    for (const socket of this.state.getWebSockets()) {
      const info = socket.deserializeAttachment();
      if (info?.admitted && info.peerId !== exceptPeerId) this.send(socket, payload);
    }
  }
  findPeer(peerId) { return [...this.state.getWebSockets()].find(s => s.deserializeAttachment()?.peerId === peerId); }
  async webSocketMessage(socket, raw) {
    const sender = socket.deserializeAttachment(), message = parseMeetingMessage(raw);
    if (!sender || !message) return;
    if (message.type === "leave") { try { socket.close(1000, "left"); } catch {} return; }
    if (["admit", "reject", "kick"].includes(message.type)) {
      if (sender.role !== "host") return;
      const target = this.findPeer(message.to), info = target?.deserializeAttachment();
      if (!target || info?.role !== "guest") return;
      if (message.type === "admit") {
        if (info.admitted) return;
        info.admitted = true; target.serializeAttachment(info);
        const peers = [...this.state.getWebSockets()].map(s => s.deserializeAttachment()).filter(p => p?.admitted && p.peerId !== info.peerId).map(p => ({ peerId: p.peerId, displayName: p.displayName }));
        this.send(target, { type: "admitted", peerId: info.peerId, peers });
        this.sendAdmitted({ type: "peer-joined", peerId: info.peerId, displayName: info.displayName }, info.peerId);
      } else if (message.type === "reject") {
        this.send(target, { type: "rejected" }); try { target.close(1008, "not-admitted"); } catch {}
      } else {
        this.send(target, { type: "kicked" });
        this.sendAdmitted({ type: "peer-left", peerId: info.peerId, reason: "removed" }, info.peerId);
        try { target.close(1008, "removed-by-host"); } catch {}
      }
      return;
    }
    if (["offer", "answer", "ice", "mute-state"].includes(message.type)) {
      if (!sender.admitted) return;
      const target = this.findPeer(message.to), info = target?.deserializeAttachment();
      if (!target || !info?.admitted || info.peerId === sender.peerId) return;
      this.send(target, { ...message, from: sender.peerId, displayName: sender.displayName });
    }
  }
  async webSocketClose(socket, code, reason) {
    await this.onClose(socket);
    try { if (code >= 1000 && code < 5000 && ![1004,1005,1006,1015].includes(code)) socket.close(code, reason); else socket.close(); } catch {}
  }
  async webSocketError(socket) { await this.onClose(socket); }
  async onClose(socket) {
    const info = socket.deserializeAttachment();
    if (!info) return;
    if (info.role === "host") await this.endMeeting("host-disconnected");
    else {
      this.sendAdmitted({ type: "peer-left", peerId: info.peerId }, info.peerId);
      for (const peer of this.state.getWebSockets()) if (peer.deserializeAttachment()?.role === "host") this.send(peer, { type: "guest-left", peerId: info.peerId, displayName: info.displayName });
    }
  }
  async endMeeting(reason) {
    const existing = await this.state.storage.get("meeting");
    if (!existing) return;
    await this.state.storage.delete("meeting");
    for (const socket of this.state.getWebSockets()) {
      this.send(socket, { type: "meeting-ended", reason });
      try { socket.close(1000, reason); } catch {}
    }
  }
}
