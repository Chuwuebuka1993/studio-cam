# Studio Cam in GitHub Codespaces

This repository includes a preconfigured Codespaces development environment.

## Open the actual project

1. Open the repository: https://github.com/Chuwuebuka1993/studio-cam
2. Select the branch **feature/studio-cam-codespaces-ready** (or its pull request).
3. Select **Code → Codespaces → Create codespace on feature/studio-cam-codespaces-ready**.
4. Wait for the environment to finish creating. The repository files appear in the Explorer.
5. Open **Terminal → New Terminal**. This is a cloud development machine, unlike github.dev, which is an editor without a build terminal.

## Run the tests

The environment runs the test suite once after creation. To run it again:

```bash
npm test
```

## Preview Studio Cam

Start a local static web server from the repository root:

```bash
python3 -m http.server 4173
```

In the Codespaces **Ports** panel, open port **4173** in the browser. Codespaces forwards the preview over HTTPS, which is required for browser camera access.

Stop the server with **Ctrl+C** in the terminal.

## Camera verification

The preview URL must be opened in a supported browser and camera permission must be granted. A successful unit-test run does not prove that a physical camera works. Verify on the target Android phone and desktop Chromebook separately.

## Current infrastructure boundary

- Camera capture and local media features run in the browser.
- Session signalling requires the separately deployed Cloudflare Worker and Durable Objects.
- TURN/SFU infrastructure and external live relay are not included in this Codespaces setup.
- Do not add API keys, stream keys, or private credentials to repository files.

Codespaces may have usage limits or charges after any free quota. Stop or delete the codespace when it is not in use.
