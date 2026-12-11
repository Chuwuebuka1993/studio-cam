# Studio Cam Quality, Architecture and Verification Baseline

**Product priority:** camera capture and image/video enhancement. Creator production is the primary workflow. Session Studio, private Media Control, meetings and music accompaniment are supporting workflows that must never degrade the camera path.

This document is an engineering target and verification plan. It is **not** a claim of ISO certification or production readiness.

## 1. Product quality standards

| Reference | Application to Studio Cam | Evidence required |
|---|---|---|
| ISO/IEC 25010:2023 | Product quality model: functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility and safety | Requirements-to-test traceability and release quality report |
| ISO 9241-210:2019 | Human-centred design throughout the product lifecycle | User journeys, task testing on phone and desktop, usability findings |
| ISO/IEC 40500:2025 (WCAG 2.2) | Accessibility of controls, labels, keyboard operation, contrast, focus and touch targets | Automated accessibility scan plus manual keyboard/screen-reader checks |
| ISO/IEC 27001:2022 | Risk-based information-security management and operational controls | Threat model, access review, secret handling, incident and retention policies |
| ISO/IEC/IEEE 12207:2026 | Defined software lifecycle from requirements through development, operation, maintenance and retirement | Change records, reviews, tests, release evidence and maintenance plan |

Conformance to a standard must be evaluated against its complete normative requirements. A checklist in this repository does not itself establish certification.

## 2. Product hierarchy

1. **Camera Studio (primary):** start camera, preview, capture photo/video, enhancement, camera controls, local media library.
2. **Creator Production:** scenes/layout, audio mix, recording and authorised live contribution.
3. **Private Media Control:** controller-issued camera positions, source preview, programme selection and controlled hand-off.
4. **Session Studio:** meetings, presentations, training, programmes and other universal sessions.
5. **Worship accompaniment:** optional generated instrumental bed; off by default and never required for camera operation.

The initial screen must lead with the live camera preview and a clear capture action. Avoid a catalogue/dashboard as the primary experience. Keep advanced controls in contextual panels and keep the preview visible.

## 3. Reference-product design lessons

- **Open Camera:** expose device-supported focus, exposure, white balance, zoom and capture controls; clearly indicate that availability depends on the phone and camera API.
- **Blackmagic Camera:** keep frequently used exposure, lens, frame-rate, timecode and audio indicators directly accessible in a compact heads-up display.
- **OBS Studio:** use a Preview → Take/Transition → Program model for production. Operators prepare a scene before making it live; viewers should not see unfinished changes.

These are design references, not code dependencies or claims that Studio Cam has identical native-camera capabilities.

## 4. Programming-language policy

- **TypeScript:** default language for browser UI, camera orchestration, settings, media library, session and feature modules. Migrate the current JavaScript incrementally; do not rewrite the application wholesale.
- **JavaScript/TypeScript on Cloudflare Workers:** retain the existing signalling service. Keep the browser and Worker contracts typed and versioned.
- **Rust + WebAssembly:** permitted only for a measured CPU-heavy image/video kernel that cannot meet the performance budget in the existing browser pipeline. Require benchmark evidence, fallback behaviour and cross-browser tests before adoption.
- **Java:** not selected for the current browser-first product. Add it only if a concrete Android-native service or enterprise integration requires it.
- **Python:** use for offline model experiments, dataset evaluation and build-time tooling, not as a runtime dependency for the camera capture path.

Do not add languages or frameworks for prestige. Every additional runtime increases build, debugging, security and maintenance surface.

## 5. Camera pipeline invariants

- Camera permission and capture must work before optional AI models load.
- Preserve the original captured source; enhancements are reversible and must not silently replace originals.
- Default profile remains **Balanced**; processing priority remains **Adaptive**.
- Request only capabilities reported by the active device. Never imply that browser software can change a fixed lens aperture or unsupported hardware controls.
- Show actual negotiated width, height and frame rate, not merely requested settings.
- Keep optional AI processing throttled under load. The preview must degrade gracefully before camera capture becomes unusable.
- Distinguish optical/digital zoom, hardware controls, CSS/canvas effects and AI inference in labels.
- Do not label a blur filter as denoising. True video denoising requires a validated temporal/spatial algorithm and image-quality testing; until then the simple blur control must be described as softening.
- Preserve EXIF metadata deliberately and provide a privacy choice for location and metadata removal.
- Keep the source camera, enhanced preview, recorded output and live programme output as explicit pipeline stages.

## 6. Media and security invariants

- Use W3C Media Capture and Streams and WebRTC APIs; test permission denial, device changes, track ended, reconnect and browser lifecycle.
- Separate signalling state from actual media state. A connected WebSocket is not proof that video or audio is flowing.
- Private camera operator credentials must never grant meeting access. Meeting invitations must never grant Media Control permissions.
- Enforce host/controller permissions on the server, not only in the UI.
- Use HTTPS, short-lived room credentials, token hashing at rest, origin allow-lists, bounded payloads, rate limits and auditable lifecycle events.
- Never put API keys or platform stream keys in browser code or the public repository.
- Do not claim mass-audience broadcast from peer-to-peer mesh. Larger rooms require a deployed and tested SFU plus TURN connectivity.
- Local recordings stay local unless the user explicitly chooses an external destination.

## 7. Worship accompaniment constraints

- The accompaniment is optional, off by default, and generated locally with Web Audio; no paid API or bundled commercial song is required.
- The first version uses a piano-like synthesized timbre and diatonic chord patterns. It estimates a likely key from sustained vocal pitch history; it does not yet understand every sung chord, lyric, melody or worship song.
- Provide manual key and style controls because automatic key estimation can be wrong in noisy rooms, with multiple singers or when the melody does not establish a clear tonal centre.
- Keep the music level low, provide a stop control, and warn about microphone/speaker feedback. Headphones are recommended.
- Only user-owned, licensed, public-domain or otherwise authorized music recordings may be used as background tracks. Do not bundle commercial gospel recordings.
- Verify the final mix in camera recordings, direct live output, meetings and Media Control output separately.

## 8. Required release gates

A GitHub Actions green check is necessary but not sufficient.

### Automated
- Unit tests for image transforms, key estimation, session authorization, asset validation and media state transitions.
- Browser syntax/type checks, linting, dependency/license review and static security checks.
- Regression tests for camera start/stop, camera switch, recording, track replacement, room admission and controller revocation.

### Real-device
- Android Chrome on a low/mid-range phone and desktop Chromium; add Safari/Firefox where supported.
- Front/rear camera switching, supported resolutions, frame rates, focus/exposure controls, orientation, background/foreground and incoming phone call interruptions.
- Camera capture with AI off/on under Adaptive processing; verify actual frame rate, dropped frames, memory and battery/thermal behaviour.
- Record and replay video with mic only, music only, mic + music; test clipping, latency, feedback and audio/video sync.
- Two separate networks for Media Control and meetings; test TURN/NAT failure, reconnect, host departure, revocation and track-ended behaviour.
- Validate the actual deployed Worker and relay only after an explicit staging deployment.

### Release decision
A feature is not marked **TESTED** until the relevant automated and real-device checks pass. A deployment is not marked **CONNECTED** until a real endpoint and media flow are verified. A feature that is only a UI or code path remains **IMPLEMENTED**, not production-ready.
