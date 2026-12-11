# Studio Cam session service

This is the signalling/control plane for private Studio Cam watch sessions. It does **not** carry or record video. Browser peers exchange WebRTC offers, answers and ICE candidates through a Cloudflare Durable Object; media travels directly between the camera owner and each viewer.

## Security model

- A room has one owner token and one viewer bearer token.
- Only the owner can end the room.
- Viewer links are private bearer links: anyone who receives the link can watch until the owner ends the room or it expires.
- The owner token is held only in page memory and is never placed in the viewer URL.
- Maximum six concurrent viewers per room; this is a small-room P2P mode, not a scalable broadcast CDN.
- Rooms expire after six hours.
- No camera is opened on a viewer device; viewer mode is receive-only.
- The service stores token hashes, not raw tokens.

## Deploy

1. Install Node.js and Wrangler on a development machine.
2. Run `npm test`.
3. From this directory run `npx wrangler login`.
4. Run `npx wrangler deploy`.
5. Copy the generated Worker URL, for example `https://studio-cam-sessions.<account>.workers.dev`.
6. In Studio Cam open **Share Camera**, paste the Worker URL and save it.

The configured `ALLOWED_ORIGIN` must match the exact origin hosting Studio Cam. If using a custom domain or a different Pages URL, update it before deployment. `APP_ORIGIN` is the app base URL used to generate viewer links.


## Private media camera coverage rooms

Media coverage is a separate controller-managed mode, not a public meeting room. It uses the `MEDIA_ROOMS` Durable Object binding (migration `v3`):

- `POST /api/media-rooms` with `{"consent":true,"capacity":6}` creates a private controller room. Capacity defaults to six and is bounded at twelve camera sources.
- `POST /api/media-rooms/{roomId}/cameras` with `Authorization: Bearer <controllerToken>` and `{"cameraName":"Stage Left"}` issues one single-camera operator link. Only the controller can issue links.
- `GET /api/media-rooms/{roomId}/ws?role=controller|camera&token=...&cameraId=...` upgrades to the private signalling socket.
- `DELETE /api/media-rooms/{roomId}` with the controller bearer token ends the room and revokes all camera links.

Camera links are individual bearer credentials, scoped to one issued camera slot. The credential is placed in the URL fragment (after `#`), so it is not sent in the HTTP request or ordinary referrer header; the client removes it from browser history after reading it. There is no public join request or waiting room in this mode. Operators can publish only their assigned camera; they cannot admit users, control other cameras, or choose the programme source. The controller sees connected camera previews, can remove a source, and chooses one camera as the current programme feed. The existing WHIP broadcaster can then send that selected feed to the configured relay. The privileged controller link must not be shared with camera operators or the public. Controller and camera bearer credentials are placed in URL fragments rather than query parameters.

Six camera sources are the recommended default. The implementation permits up to twelve as an administrative ceiling, not a performance guarantee. The controller browser receives every camera feed directly over WebRTC, so CPU, memory, upload/download bandwidth and mobile network quality can become bottlenecks well before twelve. This is a controller-to-camera peer topology, not an SFU. STUN is configured; managed TURN is not. Some mobile carrier NATs may block connectivity. A larger production deployment should use an SFU and TURN before relying on more than a small media team.

The room expires after six hours. Controller disconnection ends the room and revokes its camera links. The service stores only SHA-256 hashes of controller and camera tokens. Camera links should be delivered privately to the assigned operator and treated as secrets.

## Moderated meetings

The Worker also exposes a separate meeting API backed by the `MEETINGS` Durable Object binding (migration `v2`):

- `POST /api/meetings` with `{ "consent": true, "hostName": "Host", "meetingName": "Studio Cam Meeting", "capacity": 4 }`
- `GET /api/meetings/{meetingId}/ws?role=host|guest&token=...&name=...` (WebSocket upgrade)
- `DELETE /api/meetings/{meetingId}` with `Authorization: Bearer <hostToken>`

The host receives a private host token; guests receive a separate shared invitation token. Both are stored as SHA-256 hashes in the Durable Object. Guests are held pending until the host admits them. The host can reject or remove guests. Meeting capacity is clamped to 2–4 participants including the host, and the meeting expires after three hours.

Meeting media is direct WebRTC peer-to-peer mesh, not an SFU. Each participant establishes a connection to every other admitted participant. The four-person ceiling is intentionally conservative; it is not a scalable Zoom replacement. Public STUN is configured in the browser, but there is no managed TURN or SFU in this release. Some carrier-grade NATs and restrictive mobile networks may fail to connect. Test across different networks before relying on the service.

The meeting host can compose the participants into a browser canvas and use the existing WHIP output for a configured relay. External WhatsApp/Zoom links are opened in their original app/browser; the Worker cannot import media from those calls.

## Network and scaling limits

This is direct WebRTC peer-to-peer delivery. The camera owner's upload bandwidth grows with each viewer, and some mobile networks/NATs require a TURN server. Configure TURN credentials in a future managed deployment before promising broad connectivity. For large audiences, use an SFU/media relay (for example MediaMTX in a properly secured deployment) and a separate viewer authorization layer. Do not expose an open relay.

## API

- `GET /api/health`
- `POST /api/rooms` with `{"consent":true}`
- `GET /api/rooms/{roomId}/ws?role=owner|viewer&token=...` (WebSocket)
- `DELETE /api/rooms/{roomId}` with `Authorization: Bearer <ownerToken>`

This service is not deployed by committing the source. Deployment requires an authenticated Cloudflare account and an explicit deployment action.
