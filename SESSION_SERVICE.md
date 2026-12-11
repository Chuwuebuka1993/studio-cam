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

## Network and scaling limits

This is direct WebRTC peer-to-peer delivery. The camera owner's upload bandwidth grows with each viewer, and some mobile networks/NATs require a TURN server. Configure TURN credentials in a future managed deployment before promising broad connectivity. For large audiences, use an SFU/media relay (for example MediaMTX in a properly secured deployment) and a separate viewer authorization layer. Do not expose an open relay.

## API

- `GET /api/health`
- `POST /api/rooms` with `{"consent":true}`
- `GET /api/rooms/{roomId}/ws?role=owner|viewer&token=...` (WebSocket)
- `DELETE /api/rooms/{roomId}` with `Authorization: Bearer <ownerToken>`

This service is not deployed by committing the source. Deployment requires an authenticated Cloudflare account and an explicit deployment action.
