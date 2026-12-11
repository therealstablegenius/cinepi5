# Blueback Radio Headend

A private, responsive control application for Blueback Radio. Requires Python 3.10 or newer. On Windows, run Start-Windows.cmd. On macOS or Linux, run `python3 server.py`. Open http://localhost:8090 and sign in with the appropriate key printed in the terminal. Set BB_ADMIN_KEY, BB_SHOW_RUNNER_KEY and BB_NODE_KEY in the environment to retain distinct keys across restarts.

## Access

| Role | Cameras | OBS production | Beacon monitoring | Beacon changes |
| --- | --- | --- | --- | --- |
| Admin | Yes | Yes | Yes | Yes |
| Show runner | Yes | Yes | Yes | No |
| Beacon agent | No | No | Own heartbeat through node API | Applies saved settings |
| Visitor | No | No | No | No |

The operator and show-runner keys are separate shared role credentials. The OBS password is separate and is entered in the browser on connection. Use operator-only endpoints behind a private network or VPN, with HTTPS and proxy rate limits for remote access. Set BB_HTTPS=1 when terminating TLS at a reverse proxy. Keep the HTTP backend private. HTTPS is required for camera access on an Android phone visiting from another device. On a shared workstation, sign out and disconnect OBS after the show.

## Cameras

Each panel selects its own device, prefers the front or rear Android camera, and requests 480p, 720p or 1080p. The panel shows the actual resolution and frame rate. Hardware sliders and torch appear when the browser reports those capabilities. Depending on camera, browser and permissions, certain hardware controls and simultaneous camera access may be unavailable. Local photos and video clips download to the operator's device. Clips are up to two minutes and contain video only.

The browser camera panels are for local preview and capture. For an Android phone to appear in your broadcast, use a phone contribution app or external capture path and add it as a source in OBS. For the Blueback hardware path, connect the Roland V-8HD or VR-4HD output through your capture interface and add it to OBS. The headend can then switch it in and out via scenes and source visibility.

## Live production

Enable the password-protected WebSocket server in OBS Studio. Use ws://localhost:4455 for local operation on the OBS machine. For a remote HTTPS headend, use a private wss:// reverse proxy to the OBS WebSocket endpoint that supports WebSocket upgrades. Keep OBS authentication enabled and restrict the proxy to operator devices. Keep the stream destination and output quality in OBS.

The headend handles scene cuts, Studio Mode preview and take, transition selection and duration, scene item visibility, audio mute and level, streaming start/stop, and recording start/stop/pause/resume. The program monitor is a refreshable frame. Configure OBS multiview on a separate screen for live monitoring.

## Beacons

The included Linux agent manages dedicated Bluetooth adapters that support legacy iBeacon advertising. Use one agent per adapter, a unique node name and a distinct adapter from Bluetooth microphones or peripherals. The agent requires BlueZ hcitool, an adapter that is up, and permission to issue HCI commands. Some Linux distributions package hcitool separately. Confirm availability on the Pi before deployment.

Run `python3 beacon-node.py` on the Pi with BB_HEADEND (HTTPS headend origin), BB_NODE_NAME, BB_NODE_KEY and, optionally, BB_HCI (defaults to hci0). Each enrolled node appears in Beacons. Enable or disable advertising and set the proximity UUID, major, minor and calibrated RSSI at one meter. Calibrated RSSI is an advertised measurement, not the adapter's transmit power. Compare desired and applied revisions and check the status message. Nodes are marked offline after missed heartbeats. Verify advertisements using a scanner at the venue. Vendor-specific commercial beacon settings require that vendor's integration.

## Validation

Server-side role and beacon state tests run with synthetic nodes. Conduct a rehearsal with your actual cameras, OBS system and Bluetooth adapters before using the headend for a live show.
