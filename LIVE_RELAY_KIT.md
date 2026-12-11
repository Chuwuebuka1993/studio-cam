# Studio Cam live relay kit

This is an optional, separate deployment. GitHub Pages hosts the Studio Cam interface; this server receives one WHIP contribution stream and can forward it to authorized RTMP destinations. It is **not deployed or verified against real platform accounts yet**.

## Architecture and constraints

Studio Cam browser → HTTPS WHIP → MediaMTX → FFmpeg fan-out → platform RTMP/RTMPS ingest.

- Use a Linux VPS with a public IPv4 address, adequate upload bandwidth and enough CPU for the selected transcode profile.
- The relay is separate from the QR viewer-session service in `SESSION_SERVICE.md`.
- Platform stream keys stay in the relay's server-side `.env`; never paste them into Studio Cam.
- Platform eligibility and encoder ingest access are controlled by each platform.
- The example below re-encodes one input to H.264/AAC for compatibility. This consumes CPU.
- For a first test, configure only one private/unlisted destination.

## 1. DNS and firewall

Create an A record such as `live.example.com` pointing to the VPS public IP.

Allow inbound:
- TCP 80 and 443 for Caddy and HTTPS WHIP.
- UDP 8189 for WebRTC ICE media.

Do not expose RTSP 8554 or the MediaMTX control/API ports publicly. They are internal to the VPS in this host-network example.

## 2. Files

Create a folder and add the following files.

### docker-compose.yml

```yaml
services:
  mediamtx:
    image: bluenviron/mediamtx:latest-ffmpeg
    container_name: studio-cam-mediamtx
    restart: unless-stopped
    network_mode: host
    env_file:
      - .env
    volumes:
      - ./mediamtx.yml:/mediamtx.yml:ro

  caddy:
    image: caddy:2
    container_name: studio-cam-caddy
    restart: unless-stopped
    network_mode: host
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config

volumes:
  caddy_data:
  caddy_config:
```

### Caddyfile

Replace the hostname with your real domain.

```text
live.example.com {
  reverse_proxy 127.0.0.1:8889
}
```

Caddy obtains and renews the HTTPS certificate automatically when DNS and ports 80/443 are correct.

### .env

Create this file on the VPS only. Do not commit it.

```dotenv
FACEBOOK_RTMP_URL=rtmps://YOUR_FACEBOOK_INGEST_HOST/YOUR_APP
FACEBOOK_STREAM_KEY=REPLACE_WITH_FACEBOOK_KEY
YOUTUBE_RTMP_URL=rtmp://a.rtmp.youtube.com/live2
YOUTUBE_STREAM_KEY=REPLACE_WITH_YOUTUBE_KEY
TIKTOK_RTMP_URL=rtmp://YOUR_TIKTOK_INGEST_HOST/live
TIKTOK_STREAM_KEY=REPLACE_WITH_TIKTOK_KEY
```

Use the exact ingest URL and key shown by each platform. Some accounts will not have encoder access. Remove destinations you are not authorized to use. Restrict file permissions: `chmod 600 .env`.

### mediamtx.yml

Replace the public hostname. This configuration publishes the browser contribution at the `live` path and starts FFmpeg when the source becomes ready.

```yaml
logLevel: info

rtsp: yes
rtspAddress: :8554

webrtc: yes
webrtcAddress: :8889
webrtcAllowOrigins: ["https://chuwuebuka1993.github.io"]
webrtcLocalUDPAddress: :8189
webrtcAdditionalHosts: ["live.example.com"]

paths:
  live:
    source: publisher
    runOnReady: >
      sh -c 'ffmpeg -hide_banner -loglevel warning
      -rtsp_transport tcp -i rtsp://127.0.0.1:$RTSP_PORT/$MTX_PATH
      -map 0:v:0 -map 0:a?
      -c:v libx264 -preset veryfast -tune zerolatency
      -pix_fmt yuv420p -profile:v main -level 4.0
      -b:v 3500k -maxrate 3500k -bufsize 7000k -g 60
      -c:a aac -b:a 128k -ar 44100
      -f tee
      "[f=flv:onfail=ignore]$FACEBOOK_RTMP_URL/$FACEBOOK_STREAM_KEY|[f=flv:onfail=ignore]$YOUTUBE_RTMP_URL/$YOUTUBE_STREAM_KEY"'
    runOnReadyRestart: no
```

This minimal file shows two destinations. Add TikTok only after verifying its exact ingest URL and key format for your account. If a platform's ingest URL already contains the full stream path, do not blindly append another slash; build the destination as that platform specifies.

The browser's WHIP URL is:

```text
https://live.example.com/live/whip
```

## 3. Start and inspect

From the folder containing the files:

```bash
docker compose config
docker compose up -d
docker compose ps
docker compose logs -f mediamtx
```

Check that Caddy has obtained the certificate and MediaMTX reports its WebRTC listener. Then open Studio Cam → Settings → Go Live and enter the WHIP URL above.

## 4. Operational safeguards

- Never commit `.env`, platform keys, or private ingest URLs.
- Do not publish the relay without authentication and abuse controls appropriate to the audience.
- Monitor VPS CPU, memory, outbound bandwidth and FFmpeg logs.
- Stop the stream in Studio Cam before restarting the relay.
- Use a separate key per platform and rotate keys if exposed.
- Multi-platform fan-out increases outbound bandwidth. A 3.5 Mbps video sent to three platforms needs roughly 10.5 Mbps of sustained server egress plus overhead.
- Test with an unlisted/private stream first. Confirm audio, video, orientation, latency and destination status independently.

## Important limitations

The current Studio Cam WHIP client posts a gathered SDP offer and expects an SDP answer. It has not yet been end-to-end verified against this relay configuration. Some networks require TURN or a TCP ICE fallback. The P2P QR viewer sessions are a separate feature and are not routed through this RTMP fan-out.

For production, add authenticated publish paths, server-side secret injection, per-platform process supervision, reconnect/backoff, health reporting and resource limits. Do not expose a shared relay endpoint that lets anonymous visitors publish to your platform accounts.
