# Two-device pairing and synchronization plan

## Product decision (approved)
- One owner only: Akram Wahas. No employee accounts or staff roles.
- Exactly two enrolled devices at most: one primary and one pre-approved backup.
- The second device is enrolled by scanning a short-lived QR code shown inside the first device's app (WhatsApp linked-device style).
- Both enrolled devices may be used at the same time.
- Data changes synchronize automatically when online. Offline work remains local and is queued for later synchronization.
- A third device is never admitted through the normal pairing flow. Replacing a lost device requires owner recovery and revocation of the lost device.
- No monthly subscription feature. Water unit price remains 800 YER. Historical invoices, readings, payments and customer ownership must not be rewritten.

## Current baseline findings
- The app persists business data locally in IndexedDB, with a localStorage mirror (src/db/storage.ts).
- The current Express server (server.ts) exposes health and OCR routes but has no persistent owner/device registry, pairing endpoint, event log, or synchronization database.
- The current invoice helper (src/utils/format.ts) calculates the next number from records supplied by one device. It is not a global atomic allocator and cannot guarantee uniqueness when two devices issue invoices concurrently.
- The current public/invoice-paper.webp is not a valid WebP image; file signature inspection identifies it as an OpenPGP public key. Do not print it as a template or replace it with a guessed design.
- Existing CI validates TypeScript, 10 regression tests, web build, and a debug APK. It does not provide a signed release APK without Android signing secrets.

## Security and pairing protocol

### Device identity
- Each installation generates its own asymmetric device key pair. The private key never leaves that installation.
- Android production builds should use Android Keystore-backed P-256 signing keys. Web/PWA fallback must use non-extractable WebCrypto keys and clearly document its weaker device binding.
- The server stores only the public key, device identifier, slot (primary or backup), enrollment/revocation timestamps, and last-seen timestamp.
- PIN is an additional local owner check, not a device identity. Knowing the PIN alone must never enroll a device or grant a device identity.

### QR enrollment
1. Primary device requests a pairing challenge from the server after owner PIN/recovery confirmation.
2. Server creates a cryptographically random, one-use pairing secret, stores only its hash, and sets a short expiry (90 seconds).
3. Primary app displays the QR code containing only the server origin, pairing challenge ID, one-use secret, and protocol version. It must not contain the owner PIN, business records, or private keys.
4. Backup app scans the QR, generates its own key pair, and submits its public key plus proof of possession.
5. Primary app displays the proposed device and asks the owner to approve. Approval is signed by the primary device key.
6. Server atomically consumes the challenge and enrolls the new public key as the backup only if the primary is still authorized and the two-device limit is not exceeded.
7. Both devices receive a fresh session; the QR secret is invalid immediately after use or expiry.

### Revocation and recovery
- Either device may be revoked only through an authenticated owner recovery flow.
- Revocation invalidates sessions and future writes from that device immediately when the server is reachable.
- Replacing a device requires owner recovery, explicit revocation of the old device, and a fresh QR enrollment. A PIN entered on an unregistered phone is insufficient.
- Do not silently promote an unknown device or a staff device to owner.

## Synchronization model
- Do not synchronize by replacing whole IndexedDB stores or by last-write-wins snapshots.
- Use an append-only operation/event log with stable UUID operation IDs, device ID, entity type/ID, base revision, creation time, payload, and server acknowledgement.
- Every operation is idempotent: replaying the same operation ID has no second effect.
- The server validates device authorization and operation shape before accepting a batch.
- Each device stores an outbound queue and server cursor. On reconnect it uploads pending operations, then downloads operations after its last acknowledged cursor.
- Conflict rules must be domain-specific:
  - Readings and payments are append-only financial records; never overwrite or silently discard one.
  - A customer profile edit may use explicit revision conflict detection and ask the owner to resolve conflicting edits.
  - Meter transfers create a dated ownership/meter-history event. Old readings, invoices and payments keep their original customerId and meterNumberSnapshot; new readings attach to the new owner.
  - Cancellations are append-only cancellation events; cancelled invoice numbers remain permanently reserved.
  - Backups are immutable snapshots and do not replace the live database during normal sync.
- If offline changes conflict, preserve both source operations and show a clear resolution state. Never silently merge two financial changes.

## Globally unique invoice/receipt numbering
- The server owns one monotonic sequence for the whole business, shared by both devices.
- Reserve the next number inside a database transaction with a unique constraint before saving the financial record.
- Start after the already-reserved historical sequence 0150; the first new number is 0151, unless the verified existing data contains a higher suffix.
- A cancelled/voided invoice or receipt permanently consumes its number. Numbers are never reused.
- Offline invoice creation must not pretend to have a globally reserved number. The app should queue a draft and finalize its number after reconnecting, or use a separately reserved number range obtained online in advance. The selected approach must be implemented and tested before enabling two-device invoice creation offline.
- Enforce uniqueness across both readings and standalone payments, not merely within each table.

## Data privacy and server storage
- The server must use HTTPS, secure session handling, rate limits on pairing/recovery, and a persistent database with backups.
- Prefer application-level encryption for business-data backups and sync payloads. The key design must support both enrolled devices without sending private device keys to the server.
- The manager-only managerMeterCode is a separate confidential field. It must never be exposed to OCR, customer-facing invoice output, public export, SMS, or ordinary device UI. The external printed meter serial remains the only number used for camera/OCR matching.
- Do not upload or expose customer data until the chosen deployment and encryption/key-recovery model is configured.
- Keep the existing local-first experience. Server outage must not erase or block viewing local records; sensitive device administration and globally reserved invoice issuance require online validation.

## Proposed server API (versioned)
- POST /api/v1/pairing/challenges — primary creates a short-lived QR challenge.
- POST /api/v1/pairing/complete — backup proves possession of its new public key.
- POST /api/v1/pairing/approve — primary signs and approves the backup.
- GET /api/v1/devices — list the two enrolled device slots and status.
- POST /api/v1/devices/:id/revoke — revoke a device using owner recovery.
- POST /api/v1/sync/push — submit idempotent operation batches.
- GET /api/v1/sync/pull?cursor=... — fetch acknowledged operations after a cursor.
- POST /api/v1/invoices/reserve — atomically reserve the next global invoice/receipt number.
- GET /api/v1/health — operational health only; no sensitive data.

## Required test gates before enabling the feature
- QR expiry, one-use consumption, tampered QR, replay, unauthorized third device, and simultaneous enrollment attempts.
- Primary and backup device revocation, recovery, and lost-device behavior.
- Two devices issuing invoices concurrently; uniqueness across readings/payments; canceled numbers never reused.
- Duplicate/replayed sync batches; offline reconnect; conflict handling; interrupted upload; server restart.
- Customer transfer preserves all old invoice/readings/payment snapshots and assigns only future readings to the new owner.
- Secret manager meter code never appears in OCR payloads, invoices, SMS, or public exports.
- Migration test starts from a copy of existing IndexedDB data and proves record counts, IDs, invoice numbers, balances, and historical snapshots remain unchanged.

## Deployment prerequisites / blockers
- Choose and configure a persistent hosting target and database. The current repository does not contain production hosting credentials or a configured database.
- Configure HTTPS/domain, database backups, and server secrets outside source control.
- Configure the Android release keystore before distributing an update APK.
- Obtain the original invoice-paper PNG from the owner and verify its actual file signature and visual layout before enabling the print workflow.
- No production pairing or sync should be enabled until these prerequisites and all test gates pass.
