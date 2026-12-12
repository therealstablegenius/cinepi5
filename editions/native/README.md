# Blueback Broadcast™ Native — 1.0.0 preview

Powered by **[Blueback Sync™ by Howard Rice](../../docs/blueback-sync.md)**, the Blueback Radio phone-camera contribution implementation.

[Choose an edition](../../README.md) · [Version catalog](../../VERSIONS.md) · [GitHub Actions builds](https://github.com/therealstablegenius/cinepi5/actions)

An Electron desktop application with a bundled LAN HTTPS/WebRTC pairing server, sharing the Raspberry Pi edition's original Blueback phone sender web assets. No Pi, Python runtime or external streaming provider required for desktop use. Built-in USB/webcam inputs, eight source slots, preview/program hard cuts and video-only WebM recording.

## Download / build

The source is available now. Platform binaries become available as GitHub Actions artifacts after successful builds. No prebuilt binaries or signed release are promised until verified. Select Native desktop builds in Actions, open a successful run, and download the artifact for your OS. Extract the artifact before opening the installer. GitHub may require sign-in for artifacts.

| Platform | Build target |
|---|---|
| Windows x64 | NSIS installer and portable EXE |
| macOS arm64 / x64 | DMG and ZIP |
| Linux x64 | AppImage and DEB |

These are unsigned development packages. Do not bypass OS security warnings. Obtain a signed release or build and run trusted source yourself if platform protections block an installer.

### Run the source on Windows, macOS or Linux

Install Git and Node.js 24 LTS, then:
```sh
git clone https://github.com/therealstablegenius/cinepi5.git
cd cinepi5/editions/native
npm install
npm test
npm start
```
Run npm run dist on the target operating system to build installers. The package bundler includes the shared iphone-sync/web directory from the repository, so clone the whole repository. Linux may need standard Electron desktop dependencies. No automatic update is enabled.

## Pair an iPhone

1. Connect the desktop and phones to the same trusted private Wi-Fi or Ethernet network (no guest/client isolation).
2. Select the correct private IP in the desktop app and click Start iPhone sync. Allow port TCP 8443 only on the trusted private network if the local firewall blocks it. Never port-forward it.
3. Export the public CA and securely transfer it to each authorized phone. Install the certificate profile in iPhone Settings, then enable full trust in Settings > General > About > Certificate Trust Settings. Trust only the CA you exported. Remove it when no longer required. Keep private CA keys private in the application's user data directory.
4. Click + iPhone. Scan the QR with iPhone Camera, open in Safari, sign in with the displayed operator key and start the camera. Choose rear/front and a resolution target. Repeat for additional cameras. Keep Safari open and the phone awake.
5. Choose Preview on a connected source, then CUT TO PROGRAM. Use + Local camera to add available webcams. The program is 1280x720 at a target 30 fps.
6. Start recording, stop, then save the WebM file. Recordings are video-only, held in memory until saved and capped near 500 MiB. Test a short recording before an event. Audio contribution exists in the phone transport but is not mixed or recorded by this native preview.

## Scope
Eight source slots are a UI limit, not a performance guarantee. Direct LAN WebRTC; no remote TURN, frame-accurate sync, ISO recording, physical Pi CSI control or professional audio mixer. The server rotates the operator key each launch; re-pair after restarting. Individual RBAC is not implemented. Windows/macOS/Linux binary installation, iOS certificate trust, media capture and device pairing require real hardware verification. Preserve originals and save recordings before quitting.

## Development tests
npm test exercises the room signaling protocol. Build workflow checks JavaScript syntax and packages each target independently. Actual camera capture and recording require a graphical desktop with devices.
