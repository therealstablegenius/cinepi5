# Howard “Cricket” Rice | Kansas City technology entrepreneur

Howard Rice is a full-stack developer and the founder of Howard Rice Media. His work spans assistive communication, independent broadcasting, local-first AI, and community software.

**Developer portfolio:** [therealhowardrice.cricket](https://therealhowardrice.cricket)

## Say the Name

Rice’s flagship accessibility project gives people who have difficulty speaking a way to express everyday needs using a touchscreen phrase board and text-to-speech. The project includes a sensory page that families, caregivers, and prospective partners can explore. [Open Say the Name’s sensory page](https://saythename.cricket/#sensory).

## Projects built on AXIOM0

Several of Howard Rice’s projects run on AXIOM0, the local-first software runtime he develops. Living City uses it to organize civic information. Ezmerelda uses it on Raspberry Pi 5 with optional local AI chat through Ollama. In the native AXIOM0 edition of Truck It Up!, the runtime selects the freight broker’s dispatch style while the game handles dice rolls and payouts. Blueback Radio AutoDJ uses AXIOM0 and a local Ollama model to pick the next track and speak a station ID and introduction before it, on Linux or a Raspberry Pi 5. [AutoDJ integration](https://github.com/therealstablegenius/axiom0/tree/main/axiom0/integrations/blueback_radio). [Explore AXIOM0](https://github.com/therealstablegenius/axiom0).

## Metatron and the Enoch tradition

Howard “Cricket” Rice designed Metatron as a portable field station for disaster response and site monitoring. It can be set up at a fixed site or carried in a response vehicle. ESP32-S3 sensor nodes collect readings in the field. A Raspberry Pi 5 brings those readings together, and a phone dashboard gives the operator a way to review conditions at the site.

When equipment reports a fault, AXIOM0 considers the new observation alongside earlier reports from the same incident. Ollama runs the language model locally to help recommend a next step. The operator can review what the system observed, the sequence of events, and why it recommends continued observation, an inspection, or a recovery action.

A network switch illustrates how the system is designed to work. A single fault report can be logged for observation. Repeated reports can prompt a restart recommendation. Recovery rules limit repeat attempts and require operator approval for a critical switch. Live restart capability depends on configured hardware adapters, trusted telemetry, and device credentials. The incident record preserves the observations and the decision for later review.

### Mobile station — monitoring from a response vehicle

The vehicle carries its own working station. Its parts list specifies four general-purpose ESP32-S3 nodes, a Raspberry Pi 5 hub with 16 GB of memory, and a 2 TB NVMe drive. A second Pi 5 is recommended for camera and audio processing. This division lets the hub keep recording events and serving the dashboard while the other computer handles a camera feed. A smaller solo configuration calls for two general-purpose nodes and one hub.

The vehicle configuration calls for two presence sensors, two power monitors, and two environmental modules in its recommended sensor mix. A local Wi-Fi access point lets an operator open the dashboard on a phone. A low-light USB camera can provide a visual check; thermal imaging and a compatible Cadillac STS night-vision system are optional inputs. Regulated vehicle power and short-duration backup power are designed to give the computers time to save data and shut down when vehicle power drops.

### Base station — maintaining the site record

The fixed configuration specifies six general-purpose ESP32-S3 nodes and four presence sensors. It budgets for three environmental modules and three power monitors, allowing readings from several parts of a site to be compared. The base uses the same 16 GB Pi 5 hub and 2 TB local drive as the vehicle, with a second Pi recommended for heavier media processing. A Gigabit Ethernet switch connects local equipment, and Wi-Fi brings the dashboard to an operator’s phone or workstation.

The hub runs an MQTT message broker, which receives short reports from individual nodes. It stores events, selected video clips, and the audit record. From the dashboard, an operator can check which node reported, its last heartbeat, incidents on the site map, and equipment health. A missed heartbeat and a reported change in the environment are different observations. Keeping both in the timeline helps the next operator understand what the equipment actually reported.

### Field-to-base handoff — a loss of cellular service

Suppose a vehicle crew sees a power warning while its 5G link is down. The design calls for the vehicle hub to save the event locally and keep its dashboard available over local Wi-Fi. If fitted, LoRa can carry small telemetry messages; video clips stay on local storage. Once the configured IP link returns, queued events can be forwarded for review at base. A later shift can then see the original warning in context, alongside subsequent readings and the operator’s decision.

These are design configurations from Rice’s device description and bill of materials. The acceptance checklist calls for disconnecting 5G for ten minutes, checking that the local dashboard stays available, and confirming that queued events forward after reconnection. It also calls for interrupting vehicle power to test graceful shutdown. Field performance and unattended runtime require measurements on the assembled equipment.

The biblical connection begins with Enoch. Genesis 5:24 says that Enoch walked with God and that God took him. Centuries later, the Jewish mystical text *3 Enoch* identifies Enoch with the angel Metatron. Another Jewish tradition calls Metatron the Great Scribe. [Enoch and Metatron in Jewish tradition](https://doi.org/10.23943/princeton/9780691181325.003.0013) · [The Great Scribe tradition](https://www.marquette.edu/maqom/Chapter%203.pdf)

The image of Metatron as a scribe has personal meaning for Howard “Cricket” Rice. As a deputy city clerk in Kansas City, Missouri, Rice served as a civic scribe. He prepared meeting minutes and recorded council actions so residents could trace a decision back to the meeting where it was made. He carried that practice into his Metatron device. Its incident history lets an operator look back at what the sensors detected and in what order before deciding how to respond.

## Selected projects

- [Ezmerelda](https://github.com/therealstablegenius/Ezmerelda1) — A Raspberry Pi 5 assistant built on AXIOM0 that reads local sensors and supports offline speech and optional chat through Ollama.
- [Blueback Broadcast Cloud Edition (formerly CinePi5)](https://github.com/therealstablegenius/cinepi5/tree/cloud-edition) brings iPhone camera contribution, Blueback Radio production controls, and cloud storage into an independent studio workflow.
- [Blueback Broadcast](https://bluebackbraodcast.cricket) is live. Crews sign up, pair a headend with a one-time code, watch camera health from anywhere, and record, program and stream on one subscription. Version 3 (Hardened) adds a native C++ program switcher that cuts on the frame it confirms, a provisioning server that enrolls any iPhone, and an iOS capture app that records each master to the camera's own drive. The capture app builds and passes simulator tests in CI; phone testing is still ahead.
- [Something Good KC](https://somethinggoodkc.vip) is Rice’s ordering app for My Gifted Hands Catering: soul food pop-up pre-orders with Stripe, live order tracking, text and push alerts, a kitchen dashboard, a hand-blended oils shop with formula safety limits, and Something Good TV. [Source](https://github.com/therealstablegenius/somrthinggoodkc).
- [channel-player](https://github.com/therealstablegenius/somrthinggoodkc/tree/main/packages/channel-player) is a drop-in 24/7 TV channel for any website. It plays YouTube, MP4 and HLS on one shared clock and can find videos that may legally be shown. It powers Something Good TV and Dreamcatchers’ Dream TV.
- [Blueback Radio](https://bluebackradio.com) connects Rice’s work as DJ Section8 with the tools he develops for live production.
- [AfroLedger](https://afroledger.org) is home to AfroKoin, which Rice began developing after serving as secretary for the Mayor’s Commission on Reparations in Kansas City, Missouri. His goal is to give businesses a way to fund reparations for Foundational Black Americans. AfroLedger now has its own wallet onboarding, a membership pilot, and consent-based research tools. [Source](https://github.com/therealstablegenius/AFROLEDGER).
- **GodKoin** is Rice’s faith-inspired AfroLedger project for recognizing divine deeds. Its purpose is to honor people who serve others through good deeds that please God.
- [Truck It Up! Freight Run](https://beatchochin.itch.io/truck-it-up) is Rice’s two-player freight strategy game.


## Civic software

- **Chambers Desk** — Manages reservations for the Kansas City Council Chambers.
- **Clerk Access** — Tracks accessibility findings and whether repairs have been verified.
- **3rd District Dashboard** — Brings neighborhood quality-of-life data together for Kansas City residents.

## Additional technology and media developments

- **AXIOM0 v2 for Raspberry Pi 5** — Runs a local Ollama model on Raspberry Pi hardware. [Explore the Pi edition](https://github.com/therealstablegenius/Axiom0v2pi5).
- **Hidden Hands** — Uses beacons, QR codes, and NFC to connect audiences with artists, music sales, and live streams.
- **CBT Speaker Array** — Combines a design script, acoustic simulation, and a physical curved loudspeaker array.
- **Howard Rice Media** — Develops independent productions including Magic Girl Black, Crossroads, Midnight in KC, and the planned DJ Section8 Presents Chroma Toxic live series.
- **The Adventures of Mr. Doo~Be~Flunkin** — A screenplay being developed into a children’s learning series about confidence and test anxiety.
- **DreamBook and Dreamcatchers Kitchen** — Motorcycle club software for ride coordination, group communication, and kitchen orders, with live order tracking, an offline order outbox, ride-stop navigation, a hazard map, and Dream TV, a 24/7 club channel. [DreamBook member sign-in](https://deamcarchersmc.com/dreambook) · [Dreamcatchers Kitchen menu](https://deamcarchersmc.com/)
- **Root & Flannel** — A digital toolkit for rootwork and personalized charms.

## Licensing and partnerships

To discuss a Say the Name pilot, software licensing, or a custom deployment, tell Howard Rice Media which project you’re interested in, who would use it, and how many sites you have in mind. [Contact Howard Rice Media about licensing](mailto:therealhowardrice@gmail.com?subject=Howard%20Rice%20Media%20licensing%20inquiry).
