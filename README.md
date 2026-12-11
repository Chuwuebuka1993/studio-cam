# Studio Cam

A browser-based creator camera studio. The interface is designed for Android Chrome and desktop browsers, with a lightweight capture path and optional AI effects.

### Quality and standards

See [QUALITY_STANDARDS.md](./QUALITY_STANDARDS.md) for the camera-first product hierarchy, ISO/W3C alignment targets, programming-language policy and release verification gates. These are engineering targets, not a claim of certification.

### Universal Session Studio and separate production modes

- **Session Studio** is the universal meeting experience for meetings, learning and training, live programmes, presentations, elections and assemblies, and incident coordination. It supports people, presentation, screen-share, tools and authorised live-camera stage modes.
- Hosts can prepare local PDF and image previews. Opening a file does not automatically share it. PowerPoint and Word files are prepared for presentation through explicit screen sharing.
- A meeting host can select the currently active programme camera from Media Control when the controller has an active selected camera. The bridge publishes only the selected video track into the meeting; it does not expose the private camera-room credentials or controller functions. Guests cannot select production feeds.

### Separate live production modes

- **Media Control** is a private coverage room for church, event and field media teams. The controller issues one camera link per assigned operator, monitors the connected sources, removes a source when needed, and selects the current programme camera. Six sources are recommended by default; the controller can configure up to twelve, subject to browser and network limits. Camera operators cannot admit other users or switch the programme feed.
- **Meet** is the invitation-link meeting room for classes, camps, elections and incident coordination. Guests request entry and the host moderates the room. It remains a separate participant meeting, not a private camera-team control room.

Media Control uses direct WebRTC camera-to-controller connections and the existing WHIP programme output. It is a small-team workflow, not a cloud SFU or broadcast CDN. See [SESSION_SERVICE.md](./SESSION_SERVICE.md) for endpoint, privacy and scaling details.

## Open the app

Serve the repository over HTTPS (for example, GitHub Pages). Camera and microphone access generally require HTTPS or localhost. Open the site and tap **Tap to start camera**.

## Current camera features

- Camera and microphone selection, device switching, actual camera capability controls when exposed by the browser.
- Resolution and frame-rate requests; the browser may negotiate lower values depending on the phone.
- Output aspect ratios: original, 9:16, 16:9, 1:1 and 4:5.
- MP4/WebM video container selection based on browser support; JPEG/PNG photo output.
- Balanced imaging profile by default, Faithful profile for minimal pixel changes, optional creative looks, and Adaptive processing priority by default. Adaptive processing reduces optional AI inference frequency when rendering cadence falls.
- Looks, digital zoom, grid, mirror, exposure adaptation, audio processing controls and level meter.
- Optional MediaPipe background and face effects, plus optional photo polish/upscaling.\n- Live monitoring overlays: luminance histogram, overexposure zebra warnings and focus peaking. These are monitor-only overlays and are not burned into captured or recorded media.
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

## Moderated meetings (beta)

The **Meet** control opens Session Studio for small private video meetings alongside the camera studio.

- Host creates a meeting and shares a bearer invitation URL or QR code.
- Guests request entry; the host admits, rejects or removes them.
- Participants can publish camera and microphone, mute/unmute locally, and share their screen.
- Host can end the meeting; rooms expire after three hours.
- The configured capacity is capped at four people including the host. This is a conservative peer-to-peer mesh limit, not an account-wide or enterprise capacity promise.
- The meeting host can send the composed participant layout to the existing WHIP relay for onward RTMP/RTMPS distribution when the relay is separately configured.
- Pasting a WhatsApp/Zoom/other meeting invitation opens that link in its original app or browser. Studio Cam cannot join, capture or rebroadcast another service's private call merely from its invitation URL.

### Meeting transport and security boundary

Meetings use a Cloudflare Durable Object for signalling and direct WebRTC peer-to-peer media. The Worker stores hashes of host and invite bearer tokens; it does not store meeting video. Invite links are shareable credentials: anyone who receives one can request entry until expiry, but the host controls admission. The host token is kept in page memory/session storage and must never be published.

This is a small-room beta, not Zoom-scale infrastructure. Each participant sends media directly to every other participant, which increases upload/download load as the room grows. The service currently uses public STUN only; restrictive mobile networks may require TURN. There is no SFU, managed TURN, AFA ID/SSO, central admin console, cloud recording, meeting transcript, or persistent user directory in this release. Do not advertise unlimited meetings or production-grade reliability until those services are provisioned and tested.

### Deploy meeting signalling

1. Review [SESSION_SERVICE.md](./SESSION_SERVICE.md).
2. Deploy the Worker after confirming the `MEETINGS` Durable Object binding and the `v2` migration in `wrangler.toml`.
3. Set `ALLOWED_ORIGIN` and `APP_ORIGIN` to the actual Studio Cam hosting origin and app path.
4. In Studio Cam → **Meet**, enter the deployed Worker HTTPS URL.
5. Test two devices on different networks, then gradually test three and four participants. Confirm camera/microphone permissions, admission, rejection, removal, screen sharing, leaving and host shutdown.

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

## Worship accompaniment (early feature)

The Audio panel includes an optional locally generated piano-like accompaniment. It offers Nigerian Gospel Worship, Praise and Spoken Word arrangements, manual key selection or a best-effort vocal key estimate, tempo and level controls. It can be mixed into local camera recording, normal live contribution and meeting audio. Start it before recording or starting a relay; meeting audio can switch during an active session. Voice activity automatically ducks the accompaniment when enabled. The current instrument is synthesized, not a sampled grand piano; key estimation is not full chord recognition or automatic transcription. The final Media Control programme mix and real-device audio quality still require verification. Use headphones to reduce microphone feedback.

## Not yet implemented

- Full CapCut-class editor: timeline, clip splitting/reordering, transitions, multi-track music/voiceover, captions/subtitles and render queue.
- Cloud accounts, sign-in, saved projects sync and user identity.
- Large-scale SFU delivery and managed TURN provisioning.
- AFA ID single sign-on, account registration, admin console and per-account usage quotas.
- End-to-end live relay verification and per-platform delivery health dashboard.
- Cross-device cloud backup of the local IndexedDB library.

The app is not described as production-complete until these items and device/browser end-to-end tests are completed.
