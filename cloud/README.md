# Blueback Broadcast™ — Blueback Sync Cloud — remote contribution preview
Technology directed by Howard Rice. Separate optional cloud service; existing LAN editions remain intact.

## Architecture
Worker serves HTTPS phone/studio interface and authorization API. D1 stores hashed, revocable studio licenses and release manifest records. One SQLite Durable Object per camera invitation serializes SFU negotiation. Cloudflare Realtime SFU forwards tracks; Cloudflare Realtime TURN credentials are issued for one hour to authenticated roles only. R2 releases are private; media bucket is reserved (no upload route). One camera and one receiver per room, one-hour expiry, up to six ICE credential requests per role. Multiple receiver windows are usable in OBS; integrated native preview/program remote-source ingestion is not yet implemented. TURN/SFU are complementary, not redundant. This is an integration preview, not a validated production service.

## Provision/deploy
In Cloudflare create D1 blueback-sync-db, R2 blueback-sync-releases and blueback-sync-media, Realtime TURN key blueback-sync-turn and SFU app blueback-sync-live. Keep R2 private. Save TURN secret at creation. Use scoped Wrangler auth on the operator computer, not GitHub public source. Install Node.js and run from cloud/:

    node configure.mjs YOUR_D1_UUID
    npx wrangler d1 execute blueback-sync-db --remote --file=schema.sql
    npx wrangler secret put ADMIN_KEY
    npx wrangler secret put TURN_KEY_ID
    npx wrangler secret put TURN_KEY_API_TOKEN
    npx wrangler secret put SFU_APP_ID
    npx wrangler secret put SFU_APP_SECRET
    npx wrangler deploy

ADMIN_KEY must be 64 random hex characters (generate locally with openssl rand -hex 32). If Wrangler prompts to create a Worker when setting secrets, use the intended name. The Worker creates the Durable Object through its migration. Use the resulting HTTPS URL; optionally attach a dedicated custom domain after ownership verification. Do not point the existing local Pi address at the internet.

## Issue a studio license
POST /api/admin/license with Authorization: Bearer ADMIN_KEY, Content-Type application/json, JSON { "label":"Studio A","days":30 }. Store the returned one-time license key securely. POST /api/admin/revoke with { "id":"..." } revokes future operations. POST /api/license/check validates a license. Existing connected media may continue until closed/expired; this is not an instant kill switch. No payment billing, device seats or commercial checkout yet. Limit access to trusted operators; before broader launch add WAF rate limits, account-level usage quotas, audited identity, security review and monitoring.

## Remote test
Open the Worker URL on the studio computer, enter the license and Create remote camera invitation. Copy the sender URL (capability in URL fragment) to the intended iPhone operator using a private channel. Phone uses Safari on another network, taps Start camera, and consents to camera/mic permissions. Studio selects Receive camera once publisher is ready. Turn on audio if wanted. Capture the receiver window in OBS on the production computer. Stop both ends when done. Repeat in separate windows for additional cameras. Keep Safari in foreground. Invitations are bearer secrets, not public links. Expire after one hour; issue new rooms for longer sessions. Browser reload requires a fresh invitation or closing the prior feed. Test on cellular and restrictive Wi-Fi before use. No frame-accurate sync, remote forced activation, background iOS capture or guarantee of latency/resolution. No native studio remote ingest yet. Local LAN workflow remains available.

## OTA distribution
Offline Ed25519 release signing: create a signing key outside GitHub, distribute the corresponding public key via a trusted channel, and sign the exact UTF-8 JSON.stringify array [platform,channel,version,object_key,sha256] (no extra whitespace). Encode the raw signature as 128 hex characters. Upload installer/archive to private release bucket under releases/<unique-version-path>. POST /api/admin/release with the six manifest fields described in schema.sql. The endpoint checks object existence; clients verify signature and bytes. Example:

    BLUEBACK_LICENSE=... node verify-update.mjs https://YOUR-WORKER-URL linux-x64 stable trusted-public.pem cinepi5.AppImage

The verification utility downloads only, never silently installs or executes. Compare version to your installed version before use; rollback prevention, native auto-update integration, signing automation, private media uploads, recording storage and payments are future work. Do not trust a public key obtained solely from the update server. Test a tampered signature and hash, unauthorized download, license expiry and revocation.

## Verification
    node --check src/worker.mjs
    node --check web/app.js
    node --check verify-update.mjs
Use Wrangler local development with D1 schema and mocked provider responses before staging. Live credentials, end-to-end video, quota enforcement, billing and deployment require verification. Cloudflare Realtime bandwidth can incur usage charges. No secret values in source or logs.

Reference: https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/ and https://developers.cloudflare.com/realtime/turn/generate-credentials/.
