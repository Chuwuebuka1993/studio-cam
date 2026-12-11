# Studio Cam

A browser-based creator camera studio. The interface is designed for Android Chrome and desktop browsers, with a lightweight capture path and optional AI effects.

## Open the app

Serve the repository over HTTPS (for example, GitHub Pages). Camera and microphone access generally require HTTPS or localhost. Open the site and tap **Tap to start camera**.

## Current camera features

- Camera and microphone selection, device switching, actual camera capability controls when exposed by the browser.
- Resolution and frame-rate requests; the browser may negotiate lower values depending on the phone.
- Output aspect ratios: original, 9:16, 16:9, 1:1 and 4:5.
- MP4/WebM video container selection based on browser support; JPEG/PNG photo output.
- Looks, digital zoom, grid, mirror, exposure adaptation, audio processing controls and level meter.
- Optional MediaPipe background and face effects, plus optional photo polish/upscaling.
- Video/photo capture and an IndexedDB-backed local media library with delete and save.
- WHIP contribution publishing to a separately deployed MediaMTX relay.

Camera settings are constrained by the browser and physical device. A web app cannot change a phone lens aperture. ISO, shutter, focus, white balance and torch controls appear only when the device/browser exposes those capabilities. Auto exposure also includes software image adjustments; it is not a replacement for a camera's native computational photography pipeline.

## Private camera sharing

The **Share** control creates a separate viewer-only link and QR code. The viewer opens the same hosted application in a restricted view-only screen; the viewer does not receive the camera controls and does not open their own camera or microphone.

Each camera owner gets a distinct room. The signalling service stores hashed room tokens and relays WebRTC signalling; it does not store video. Current small-room mode allows one owner and up to six concurrent viewers, with a six-hour room expiry. The viewer URL is a bearer link: anyone who receives it can watch until the owner ends the session or it expires. Share it carefully.

This first version uses direct peer-to-peer WebRTC with public STUN. The camera owner's upload bandwidth increases for each viewer, and some mobile networks require TURN. It is not a mass-audience broadcast system or a substitute for an SFU/CDN. For larger audiences use the separate live relay.

### Deploy the session service

1. Review [SESSION_SERVICE.md](./SESSION_SERVICE.md).
2. Set `ALLOWED_ORIGIN` to the exact HTTPS origin serving Studio Cam.
3. Set `APP_ORIGIN` to the full app base URL (including `/studio-cam` if using GitHub Pages project hosting).
4. Deploy the Cloudflare Worker and Durable Object using Wrangler.
5. In Studio Cam → **Share**, enter the Worker URL.

The signalling service is source code only until deployed to a Cloudflare account. It is not deployed by GitHub Pages or by committing this repository.

## Multi-platform live relay

See [LIVE_RELAY_KIT.md](./LIVE_RELAY_KIT.md). The relay receives one WHIP stream and can fan it out to authorized RTMP/RTMPS platform destinations. Stream keys belong in the relay server's private environment file, never in the browser or Git repository.

The relay configuration is an example deployment guide and has not yet been verified against a live VPS or real Facebook/TikTok/YouTube account. Test with an unlisted/private destination first. WhatsApp is used to share the viewer link; it is not treated as an RTMP ingest destination.

## Tests

Run:

```bash
npm test
node --check src/worker.js
node --check session-client.js
```

GitHub Actions runs these checks on pushes to `feature/studio-cam-creator-suite` and pull requests to `main`.

## Not yet implemented

- Full CapCut-class editor: timeline, clip splitting/reordering, transitions, multi-track music/voiceover, captions/subtitles and render queue.
- Cloud accounts, sign-in, saved projects sync and user identity.
- Large-scale SFU delivery, TURN provisioning and per-viewer moderation/approval.
- End-to-end live relay verification and per-platform delivery health dashboard.
- Cross-device cloud backup of the local IndexedDB library.

The app is not described as production-complete until these items and device/browser end-to-end tests are completed.
