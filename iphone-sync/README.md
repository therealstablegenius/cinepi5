# Blueback Broadcast™ iPhone Sync — Blueback Radio integration

Powered by **[Blueback Sync™ by Howard Rice](../docs/blueback-sync.md)**, the Blueback Radio phone-camera contribution implementation.

Reuses the Blueback Radio Phone Contribution package's Python signaling implementation and browser WebRTC sender/receiver, adapted for CinePi5. This is a separate optional service for Raspberry Pi 5 and other Debian-based Linux hosts. Existing CinePi5 installers, CSI cameras and drivers are untouched.

## Install on Raspberry Pi OS

Use a private production LAN with a reserved IPv4 address. From a fresh clone of the CinePi5 repo, run:

    hostname -I
    sudo bash iphone-sync/install.sh 192.168.1.50

Replace the example IP with the Pi's real LAN IPv4 address. The installer creates a dedicated systemd service, strong random operator key and local HTTPS certificate. Re-run with the new IP if it changes. Keep port 8443 restricted to the trusted production LAN. Do not port-forward it.

Read the key:

    sudo cat /etc/cinepi5/iphone-sync/operator.key

Transfer only the public CA certificate /etc/cinepi5/iphone-sync/ca.crt to each authorized device using a trusted method. Verify its fingerprint locally with openssl x509 -in /etc/cinepi5/iphone-sync/ca.crt -noout -fingerprint -sha256. Never distribute ca.key, server.key or service.env. Install the CA in each client's trust store. On iPhone, install the certificate profile in Settings, then enable full trust for the local CA in Settings > General > About > Certificate Trust Settings. Remove the CA when no longer needed. Alternatively configure a properly trusted certificate and the correct origin manually. Do not bypass certificate warnings. On desktop also trust the CA before opening the page.

## Use the cameras

1. On the Pi desktop or production computer, open https://192.168.1.50:8443 (use your own IP), enter the operator key and create a receiver code.
2. Scan the displayed QR code with the iPhone Camera app, open it in Safari and enter the same operator key. The receiver code is prefilled. Or open the address and type the code manually.
3. Pick front or rear camera, 480p/720p/1080p target, optionally include microphone audio, then tap Send camera and allow camera access. Keep Safari in the foreground and the phone awake.
4. The receiver shows the feed. Enable audio explicitly if needed. Open additional receiver tabs/windows for additional phones; create a unique code in each. Receiver windows have unique camera titles.
5. On a computer running OBS, capture each receiver window/display. On Linux, choose the applicable PipeWire/X11 capture mechanism. Use OBS scenes for cuts and OBS recording for the program output. Use headphones if monitoring audio. To mix existing CinePi5 camera sources, add their supported output to OBS separately.

## Scope and limits

Direct encrypted WebRTC media flows between browsers; the Pi serves signaling and pairing. If the receiver browser runs on the Pi, the Pi decodes the stream. Up to 32 active signaling rooms, not a guarantee of 32 concurrent decoded feeds. Performance, supported lenses, actual resolution, torch and frame rate depend on hardware, browser and Wi-Fi. One sender per receiver. No TURN relay, remote WAN operation, native iOS app, genlock, frame-accurate timecode, ISO recording, automatic local-file sync, automatic camera control over CSI, or frame-synchronized multicamera recording. Browser feeds are not /dev/video devices. A receiver reload or restart requires re-pairing. This first integration is for trusted operators; the shared operator key is not individual RBAC. Sign out when finished. The original Blueback OBS headend and beacon controls are not included because they are independent of the camera transport.

## Verification

    cd iphone-sync
    python3 -m unittest -v
    python3 -m py_compile server.py phone_feed.py
    node --check web/phone.js
    bash -n install.sh

On the Pi: systemctl status cinepi5-iphone-sync; journalctl -u cinepi5-iphone-sync -n 50. After installation, verify /health over trusted HTTPS, pair two devices, confirm audio and video, camera flip, stop/reconnect, and OBS recording before production. Real-device testing is required.

To disable the service: sudo systemctl disable --now cinepi5-iphone-sync. Remove its CA from client trust stores if retiring the service.
