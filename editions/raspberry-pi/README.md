# Blueback Broadcast™ — Raspberry Pi edition

Powered by **[Blueback Sync™ by Howard Rice](../../docs/blueback-sync.md)**, the Blueback Radio phone-camera contribution implementation.

[Choose another edition](../../README.md) · [iPhone Sync detailed guide](../../iphone-sync/README.md)

## Requirements
Raspberry Pi 5, official power supply, 64-bit Raspberry Pi OS, camera module where applicable, private Wi-Fi or Ethernet, administrator access. Back up an existing installation first.

## Install the wireless phone contribution service
```bash
git clone https://github.com/therealstablegenius/cinepi5.git
cd cinepi5
hostname -I
sudo bash iphone-sync/install.sh 192.168.1.50
```
Replace the example IP with the Pi's actual LAN IPv4 address. Read the operator key with sudo cat /etc/cinepi5/iphone-sync/operator.key. Follow the linked guide to securely install and trust the public CA certificate on each authorized iPhone and receiver. Open the HTTPS address on the Pi or desktop receiver and create a code. Scan the code on an iPhone, sign in and start the camera. Use one receiver window per phone and add windows to OBS for switching and recording.

## Physical camera stack
The original [5.1.0-prod installer](../../Cinipi5v8.sh), [5.0.0 installer](../../cinepi5-installer.sh), [GPIO module](../../gpio_tally.c) and [historical installer](../../Cinipi5ultimate.txt) remain available. Inspect these scripts before running with elevated permissions. Test on a spare OS image first. The phone service can be installed independently; it does not install or modify CSI drivers. Compatibility of the original hardware scripts with current OS images is not revalidated.

## Service checks
```bash
systemctl status cinepi5-iphone-sync
journalctl -u cinepi5-iphone-sync -n 50
sudo systemctl disable --now cinepi5-iphone-sync
```
The final command disables the service. Test actual phone streaming and recording before a production session. The native edition's integrated desktop switcher is separate from this Pi service.
