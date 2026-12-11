# Studio Cam — Creator Studio Upgrade Plan

## Product direction

Studio Cam is evolving from a browser camera page into a lightweight creator production studio:
Capture → Enhance → Produce → Stream → Edit → Publish.

The Android/Chromebook client remains a low-dependency PWA. Heavy transcoding, multi-destination fan-out and optional AI workloads run on an independently deployable server. No paid API, paid hosting, public relay or paid compute is enabled by default.

## Current repository baseline (audited 2026-12-11; implementation updated 2026-12-11)

The main branch contains only `index.html`. It already includes camera capture, device selection, camera capability controls, looks, MediaPipe segmentation and face overlays, recording, a temporary in-memory gallery, photo upscaling, and a WHIP client.

The feature branch now includes a README, a Cloudflare Durable Object session signalling service, session client, export preset helpers, automated tests, CI workflow and a documented MediaMTX/FFmpeg relay kit. The relay kit is still an example and has not been deployed or verified against live platforms. The WHIP client still depends on an independently deployed compatible endpoint.

## Recommended architecture

### 1. Browser/PWA client

Keep the first-load bundle small and progressively load optional modules.

- Camera engine: enumerate devices, negotiate supported constraints, report actual width/height/fps, expose focus/exposure/white balance/zoom/torch only when supported.
- Image pipeline: CSS/canvas looks, optional MediaPipe segmentation, face effects, safe GPU/CPU fallback, adaptive frame skipping and thermal-aware quality.
- Audio engine: explicit microphone capture, level meter, audio processing controls and lifecycle cleanup.
- Media library: IndexedDB-backed projects and media metadata; object URLs are temporary and must be revoked.
- Editor: non-destructive project timeline with clip trim, split, reorder, crop/aspect presets, titles, captions, transitions, audio/music tracks and export presets. Use browser-native APIs where supported; move heavier encoding to a worker or server-side FFmpeg rather than loading a huge editor stack on every phone.
- Creator assistant: opt-in workflow agent for shot lists, captions, title/description/hashtags, platform-specific aspect-ratio checks, publishing checklists and post-live summaries. Require user confirmation before publishing or sending messages.

### 2. Live production and relay service

A separate Docker Compose deployment should use a TLS reverse proxy and a media router such as MediaMTX. The browser publishes one WHIP/WebRTC contribution stream to the relay. The relay/worker fans out to authorized RTMP/RTMPS destinations. Stream keys stay server-side in environment secrets and never enter browser localStorage or client JavaScript.

Initial targets: Facebook Live, YouTube Live, TikTok LIVE and Instagram Live Producer where the account has the required live/encoder access. Each destination has its own eligibility, ingest URL, key lifecycle and platform confirmation flow. The server must report each destination independently (connected, publishing, failed, stopped).

Do not assume one universal key or that all destinations accept identical resolutions, codecs or frame rates. Start with a conservative 720p30 H.264/AAC profile and allow validated per-platform profiles after testing.

### 3. WhatsApp audience path

WhatsApp is not treated as an RTMP ingest destination. The studio should create a WhatsApp-ready event message containing the primary watch URL and platform links, then open the WhatsApp share sheet. Viewers watch on the chosen supported streaming platform. For a separate interactive room, WhatsApp group video-call links can be shared, but that is a call experience with participant limits—not a public one-to-many broadcast and not a relay target.

### 4. Security and operations

- Never store platform stream keys in the browser, IndexedDB, URL parameters, logs or analytics.
- Protect relay control endpoints with authentication, rate limits and origin checks.
- Use TLS, short-lived session credentials, server-side secret storage and per-stream authorization.
- Do not expose an unauthenticated public relay or admin API.
- Add health checks, stream status, resource limits, retention controls and clear cost estimates before deployment.
- Keep free/local mode usable without relay credentials.

## Delivery status (2026-12-11)

- **Implemented in feature branch:** camera sharing UI with QR/link, owner-only room revocation, viewer-only mode, isolated room IDs, six-viewer cap, six-hour expiry, token hashing, Durable Object WebSocket signalling, and WhatsApp share link.
- **Implemented in feature branch:** output aspect-ratio presets, MP4/WebM selection based on browser support, JPEG/PNG photo output, and IndexedDB local media persistence with delete.
- **Implemented in feature branch:** fixes for canvas frame accumulation, capture FPS selection, camera output cleanup and session lifecycle.
- **Tested:** Node unit tests for room protocol and export presets; inline browser script syntax; session client and Worker syntax via GitHub Actions. These are code checks, not device or network end-to-end tests.
- **Not deployed/tested:** Cloudflare session Worker, real QR viewer connection between separate devices, TURN traversal, MediaMTX relay, and platform RTMP fan-out.
- **Not yet implemented:** full timeline editor, multi-track audio, split/reorder, transitions, captions/subtitles, and cross-device cloud library sync.

## Delivery sequence

1. **Stability foundation:** repair microphone graph, formalize camera/audio lifecycle, add smoke tests and document actual device capability limitations.
2. **Creator camera:** improve exposure/focus/white balance/zoom controls, looks, framing guides, overlays, timer, stabilization guidance, audio meters and reliable local media persistence.
3. **Editing MVP:** project library, timeline, trim/split/reorder, text/captions, music/voiceover, crop presets and export. Test on Android Chrome and low-memory Chromebook before adding AI-heavy features.
4. **Live relay:** add a documented Docker Compose stack, MediaMTX WHIP ingest, FFmpeg fan-out worker, secure destination configuration and per-platform health status. Test with private/unlisted streams first.
5. **WhatsApp distribution:** shareable event page/message, platform watch links and optional call-link workflow clearly labelled as a group call.
6. **Creator automation:** user-approved content packaging, caption generation, publishing checklist and scheduled reminders. Direct posting only through official platform APIs and granted permissions.

## Acceptance criteria

- Camera and microphone can start, switch and stop without leaking tracks.
- Recording contains synchronized audio and video on supported browsers.
- Actual negotiated camera capabilities are displayed; unsupported settings are not presented as active.
- Media survives reload through IndexedDB and can be deleted by the user.
- Editing operations are non-destructive until export; exports play on common Android devices.
- Relay credentials remain server-side; each destination has independent status and error reporting.
- WhatsApp sharing opens a prefilled message with a valid viewer link; no false claim of native WhatsApp RTMP broadcasting.
- Performance is measured on the target Android phone and 2 GB Chromebook; AI effects degrade gracefully.

## Open dependency

The Dockerfile/relay configuration mentioned during the handoff was not present in the current GitHub repository or identified in the available file search. Reconcile that original file before replacing or extending it. This plan does not claim that a relay server has been deployed or that any social platform has been connected.
