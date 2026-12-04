# Linked project change review

लिंक्ड local project खोलने से पहले नया English-only review panel local files और cloud records की तुलना करता है। Interface के labels, headings, progress और error messages English में हैं; project का अपना text/name मूल भाषा में रहता है।

## Scope

1. Storyline & Documents: project information, parts, chapters, drafts, Trash and temporary chapter edits.
2. Naming & Facts: categories, names, descriptions, facts and naming order.
3. Settings & Word Editing: editor/Advanced Settings, individual stored configuration fields, dictionary rules and other saved metadata.

`Use cloud` imports that category/item. `Keep local` discards the competing cloud version by saving the local choice to the database. `Delete item` removes the selected record; document and metadata deletions use server tombstones. Linked backups retain the earlier data. Every conflicting item needs an explicit choice before Apply becomes available. Removed document links can only be cleared with the explicit checkbox. Missing source chapters, missing naming categories, invalid part references, duplicate final chapter titles, and deleting the last active document are rejected before application.

## Baselines and migration

`.lekhak-sync/review-baseline.json` holds paired local/cloud snapshots, remote paragraph caches and fingerprints. It is not a browser-only cache. The first review migrates available legacy sync-journal hashes/revisions. Historical item values which were never saved cannot be reconstructed; that first panel says that earlier history is unavailable. Subsequent reviews show Last sync, Local and Cloud values. Existing project TXT/JSON data is not replaced merely to establish a baseline. New links seed their first snapshot immediately after successful upload, only if both sides still match. Ordering uses relative positions, so gaps left by deleted documents are not reported as edits.

Three-way comparison classifies local-only, cloud-only and overlapping edits. Independent object-field changes and provably non-overlapping line ranges can merge. Arrays and ambiguous/overlapping edits require a selection. A pending cloud change is not automatically downloaded or overwritten by a background sync.

## Opening and background sync

`loadLocalProject`, news-project activation and news-editor restore enter the same pre-open gate before loading project data. The gate checks the linked account and acquires the per-project device lease while reviewing. The lease remains held for an online local editor and releases on project switch or page close. Other editor tabs are protected by Web Locks.

Background uploads of saved local-only changes remain supported. If an editor is open, background sync writes only its internal journal/baseline/link files, not its project TXT/JSON files. Any cloud change or conflict pauses background work and reports that review is required before reopening. A large transaction which cannot fit the existing 10,000-operation/64 MiB server limits fails before changing project files; the review remains available for a smaller selection.

When cloud access/authentication is unavailable, the user chooses `Open offline` or `Cancel`. No claim is made about unseen cloud changes. The next online open performs review. Cancel never applies the displayed choices.

## Durable application

- Capture the reviewed local fingerprint and cloud project revision.
- Validate references, selections and transaction limits.
- Prepare local file projections and one atomic server batch, including a project-wide revision guard.
- Save changed-file/cloud-record backups under `.lekhak-sync/review-backups/` and a durable `.lekhak-sync/review-pending.json` journal.
- Commit the complete cloud selection through the existing atomic/staged API.
- Verify every observed local input. Apply verified local writes, then record the completed baseline.

Lost commit responses recover using the operation receipt and the same operation ID. Interrupted local writes resume only when each file matches its recorded before/after state. Unexpected newer local edits or a newer uncommitted cloud revision invalidate the old plan and trigger a fresh comparison; backups are retained. A changed file is never silently marked synchronized by capturing it as a new baseline during an in-flight transaction. Local and cloud stores do not provide a single distributed transaction; the durable journal is the recovery boundary.

Cloud-deleted documents can be restored from a selected local version using the owner-scoped `includeDeleted=1` paragraph-read option. Ordinary reads still return 410 for deleted documents; other accounts remain blocked. The LAN API must run the updated server code (no additional database migration beyond schema 9).

No new rich-text-formatting storage system is included.

## Files

- `06u-linked-review-model.js`: comparison, safe merge and resolution.
- `06v-linked-review.js`: snapshots, staging, projection, journal recovery, pre-open gate and background protection.
- `06w-linked-review-panel.js`, `linked-review.css`: English review UI, comparison, category/item choices, progress, desktop/mobile layout.
- `06q-folder-sync.js`: legacy integration and shared format adapters.

## Verification

`node --test tests/*.test.js` and `cd server; node --test tests/*.test.js` cover comparison, conflicting edits, migration, settings, selective decisions, isolated HTTP synchronization, interrupted requests, lost commit responses, newer offline edits, active-editor uploads and revision changes during confirmation. A separate browser fixture verifies category switching, conflict-gated confirmation, Cancel, desktop layout and a 390px mobile viewport. User projects are not edited by these fixtures.
