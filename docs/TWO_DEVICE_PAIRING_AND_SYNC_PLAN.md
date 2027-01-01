# Single-device owner model

## Approved product decision
- The system is operated by one owner, Akram Wahas, from one authorized device only.
- There is no backup device, device pairing, QR enrollment, multi-device synchronization, employee account, or staff role.
- A different phone must not become the owner device merely by entering a PIN.
- If the authorized device is lost or replaced, the owner must use a documented recovery procedure. The replacement device is enrolled only after owner recovery; the old device identity is revoked where server connectivity permits.
- The app remains local-first. Business records stay in the device's local database. No customer data is uploaded to a remote server as part of this single-device design.
- Water unit price remains 800 YER. No monthly subscription feature.
- Historical invoices, readings, payments, and customer ownership must not be rewritten.

## Current implementation baseline
- Business data is persisted locally in IndexedDB with a localStorage mirror (src/db/storage.ts).
- The Express server currently provides health and OCR routes; it is not a business-data synchronization server.
- Invoice numbering currently derives the next number from locally available records. This is suitable only for the single-device model and must still be protected against duplicate issuance within that device.
- Existing CI validates TypeScript, accounting regression tests, web build, and Android APK packaging. A signed release APK requires Android signing configuration.

## Single-device identity and recovery
- Maintain one owner-device identity per installed application.
- Device identity must be distinct from the owner PIN. PIN verification alone must not authorize an unknown installation.
- On Android, use Android Keystore-backed signing keys when available. Web/PWA deployments must clearly document the weaker device binding.
- Keep private keys on the authorized device; never export them as ordinary backup data.
- Device replacement requires owner recovery and explicit revocation of the previous identity. Do not silently promote an unknown device.
- Do not add QR pairing, a second device slot, device-to-device sync queues, or multi-device conflict resolution.

## Local data integrity
- Keep the existing local-first database and preserve historical records.
- Do not replace whole IndexedDB stores as a shortcut for future device transfer or recovery.
- Financial records must retain stable IDs and immutable historical snapshots.
- Readings and payments must not be silently overwritten or discarded.
- Customer edits must preserve prior invoice, reading, and payment snapshots.
- Meter transfers must be recorded with their effective date; old records retain their original customer and meter snapshots, and only future readings attach to the new owner.
- Cancellations remain auditable and do not free invoice or receipt numbers for reuse.

## Invoice and receipt numbering
- Use one monotonic sequence on the single authorized device.
- Start after the historical number 0150; the first new number is 0151 unless verified existing records contain a higher suffix.
- Reserve each number before finalizing the financial record. Cancelled/voided numbers remain permanently consumed.
- Enforce uniqueness across invoices and standalone receipts, not merely within one record type.
- Validate duplicate issuance and recovery behavior with regression tests before release.

## Confidential meter identifiers
- Keep managerMeterCode separate from the external printed meter serial.
- The manager-only code must not be sent to OCR, printed on invoices, included in customer messages, or exposed in ordinary/public exports.
- Camera/OCR matching uses only the external meter serial number.

## Deployment and release prerequisites
- Do not upload customer data to a remote service in this single-device design.
- Keep device backups under owner control and document restore behavior before enabling production backup/restore.
- Configure an Android release keystore before distributing a signed release APK.
- Verify the actual invoice-paper PNG file signature and compare its printed layout against the owner's supplied original before declaring print fidelity complete.
- No destructive database migration should run against real customer data without a verified backup and a separately approved migration plan.

## Required test gates
- PIN alone cannot authorize an unknown installation.
- Owner recovery and old-device revocation are required for device replacement.
- Invoice and receipt numbers remain unique and cancelled numbers are never reused.
- Customer transfer preserves historical invoice, reading, payment, and meter snapshots.
- managerMeterCode never appears in OCR payloads, invoices, SMS/customer messages, or public exports.
- Restore testing preserves record counts, IDs, invoice numbers, balances, and historical snapshots.
