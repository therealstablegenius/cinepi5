# CinePi5 – Ultimate Production Camera Platform for Raspberry Pi 5

| Edition | Install guide |
| --- | --- |
| Raspberry Pi 5 camera | [Pi quick start](#quick-start) |
| iPhone camera contribution | [CinePi5 iPhone Sync](iphone-sync/README.md) |
| Cross-platform cloud and production console | [CinePi5 Cloud Edition](cloud-edition/README.md) |

![CinePi5 Banner](https://raw.githubusercontent.com/YourOrg/CinePi5/main/docs/cinepi5_banner.png) <!-- Replace or remove if not available -->

---

## What is CinePi5?

**CinePi5** transforms a Raspberry Pi 5 into a fully-automated, field-ready cinema camera system with pro-level features, robust security, and cloud-ready batch workflow.

- **One-Command Installer/Updater**: From bare metal to production camera in a single script.
- **Hardened Security**: Dedicated system user, firewall, systemd sandbox, atomic file handling.
- **OTA Updates & Rollbacks**: Always up to date—never bricked.
- **Incremental Backups & Fast Restore**: Daily, verifiable backups with chain rotation.
- **Modern Camera Stack**: GPU-accelerated preview, web API/GUI controls (ISO, Shutter, AWB), Meike cine lens support.
- **Remote Management**: GUI menu (Zenity) or CLI—works on both desktop and headless installs.

---

## Key Features

- **Zero-Click Install & Upgrade**: Just run the script, everything else is automated.
- **Security by Default**: Least-privilege service user, systemd hardening, firewall locked down.
- **Batch Backups**: Incremental, automatic, verifiable, and easy to restore.
- **OTA Updates**: Checks for updates daily, safely rolls back on failure.
- **Web & CLI Control**: Control your camera and workflow from browser, touchscreen, or shell.
- **Pro Camera Controls**: Set ISO, shutter speed, and white balance via GUI, web API, or CLI.
- **Cloud/Local Workflow**: Designed for cloud-based batch upload, editing, and asset management.
- **Self-Healing & Recovery**: Repair utility for permissions/logs, safe shutdown, disaster restore.
- **Real Onboarding**: Automatic HTML onboarding page with local URLs and usage tips.

---

## Quick Start

**Minimum requirements:**
- Raspberry Pi 5 (4GB+ RAM recommended)
- Official Pi 5 power supply
- Clean install of 64-bit Raspberry Pi OS (Bookworm or later)
- Pi Camera Module (v3 recommended)
- Internet access for first install

**To install:**

```bash
curl -fsSL https://raw.githubusercontent.com/YourOrg/CinePi5/main/cinepi5-installer.sh | sudo bash
```


## iPhone Sync — Blueback Radio camera contribution

Use iPhones as wireless WebRTC cameras for CinePi5 and OBS. The optional [iPhone Sync module](iphone-sync/README.md) includes a Pi installer, private HTTPS pairing, QR codes, camera/mic controls and receiver windows. It does not change the original camera installation.

## About the developer

[Howard “Cricket” Rice, Kansas City technology entrepreneur](https://github.com/therealstablegenius/cinepi5/blob/main/docs/howard-rice.md), also develops [Say the Name](https://saythename.cricket/#sensory), an assistive communication project. His developer profile includes additional projects and licensing contact information.
