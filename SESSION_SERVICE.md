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
