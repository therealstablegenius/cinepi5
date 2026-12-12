# Blueback Broadcast™ — Distributed Video Production by Howard Rice

**Formerly CinePi5. Every phone a camera. Every location a newsroom.**

Blueback Broadcast™ is Howard Rice Media's broadcast production platform for independent news agencies, creators, churches and event producers. Its project-specific Blueback Sync™ implementation connects authorized smartphone cameras to production workstations, reducing the need for dedicated camera and transmission hardware when suitable phones and networks are already available.

**Choose your edition.**

**[Blueback Sync™ by Howard Rice](docs/blueback-sync.md)** — wireless iPhone camera contribution technology originating in Blueback Radio, Kansas City, Missouri, and shared by both Blueback Broadcast editions. [Attribution and rights notice](NOTICE.md) · [Citation metadata](CITATION.cff)

 Developed by Howard Rice / CineSoft Labs. Both editions use the Blueback Radio iPhone camera contribution workflow: secure QR pairing and direct WebRTC video on a private network.

| Edition | Runs on | Version | Installation |
|---|---|---|---|
| [Raspberry Pi 5](editions/raspberry-pi/README.md) | Raspberry Pi OS 64-bit | Existing camera installer 5.1.0-prod; iPhone Sync 1.0 | [Pi guide](editions/raspberry-pi/README.md) |
| [Native Desktop](editions/native/README.md) | Windows, macOS, Linux | 1.0.0 preview | [Desktop guide](editions/native/README.md) |

## Pick your platform

**Raspberry Pi edition:** physical camera hardware and existing Linux camera stack, optional wireless phone contribution service, receiver browser windows and OBS workflow.

**Native desktop edition:** standalone Electron desktop application, local USB/webcam inputs, private iPhone pairing server, multicamera preview/program selection, hard cuts, video-only local program recording. No Pi required. The phone remains a Safari camera sender.

[Build instructions and platform installers](editions/native/README.md) · [Version history](VERSIONS.md) · [Build workflow](.github/workflows/native-build.yml) · [Actions artifacts](https://github.com/therealstablegenius/cinepi5/actions)

## Newsroom use case

Field reporters can contribute from authorized iPhones; a producer can select sources, monitor feeds and record local program video. Remote WAN contribution is a separate cloud preview requiring deployment and real-device validation. No guaranteed savings, broadcast-grade synchronization or performance is claimed.

## Status

Native desktop is a preview source release. Packaged installers require successful platform builds; hardware tests, code signing and notarization are outstanding. Existing Pi installers and drivers are preserved, not requalified by this release. Both editions require trusted HTTPS for iPhone camera permissions; no frame-accurate genlock, automatic footage transfer, or remote WAN relay is implemented. Do not expose the local camera server to the public internet.

## Blueback Sync Cloud — remote camera preview

[Cloud deployment and remote camera guide](cloud/README.md) · Cloudflare SFU + TURN, licensed studio invitations and verified release downloads. Separate optional service; deployment and real-device tests required.

## Intellectual property

Blueback Broadcast™ and Blueback Sync™ are claimed project marks of Howard Rice. See [rights notice](NOTICE.md) and [technology attribution](docs/blueback-sync.md). The repository retains its historical CinePi5 identifiers for compatibility. Public source does not establish patent rights or make third-party technology proprietary.

## About the developer

[Howard “Cricket” Rice, Kansas City technology entrepreneur](https://github.com/therealstablegenius/cinepi5/blob/main/docs/howard-rice.md), also develops [Say the Name](https://saythename.cricket/#sensory), an assistive communication project. His developer profile includes additional projects and licensing contact information.
