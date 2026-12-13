# बैच 07 — Cloud, linked और server

तिथि: 2026-12-10। Product code/config, running services और user data नहीं बदले। [दस source hashes और probes](BATCH_07_EVIDENCE.json)। Reproduce: `node scripts/refinement-batch07.mjs`। Mock SQL, fake fetch और VM probes; real account/server requests नहीं।

## दायरा

Targeted review: remote adapter request/identity/pagination; profiles list/connect/resume/remove; folder sync account binding/lease, local download checks और locks; linked-review prepare/apply/recovery; server authorize/manifest/apply/delete boundaries, staging transactions और lease fences। Server project-sessions और staging modules पूरे source पढ़े गए; विशाल HTTP/storage/cloud editor/folder-sync/review/administration modules केवल निर्दिष्ट paths तक reviewed हैं। Migrations और हर operation की पूरी audit अभी शेष है।

## Findings

### B07-R3-01 — blocked project पर shared authorization guard नहीं

**सुधार, बैच 09: public API bypass का पूर्व निष्कर्ष वापस लिया गया।** `http.js` में segments.length > 4 वाले project/document routes पर admin_blocked guard मौजूद है; पिछली targeted review में यह छूट गया था। Isolated real HTTP + PGlite test में blocked owner read/write दोनों 404 और stored data unchanged मिले। Shared storage helper में predicate absent है, लेकिन exposed reviewed routes की protection HTTP layer देती है। नीचे मूल विवरण historical record है; उसका “HTTP में independent gate नहीं” दावा गलत है। [सुधारा प्रमाण](BATCH_09_REVIEW_HI.md)।

**Source/predicate probe से पुष्ट; उच्च access-policy risk।** `storage.js:15` owner और non-deleted project जाँचता है, `admin_blocked` नहीं। Project listing `storage.js:56` non-admin के लिए blocked projects छिपाती है और project-links ownership query भी block check करती है; manifest/apply/read paths shared authorize पर निर्भर हैं। HTTP में independent project-block gate नहीं मिला। Delete path का own owner query भी blocked flag नहीं लेता।

अर्थ: UI list से छिपाना direct project-ID access रोकने के बराबर नहीं है। Actual blocked-project read/write end-to-end exploit इस batch में नहीं चलाया। Plan: explicit project access policy और operation matrix; owner/admin/block/deleted/read/write/staging/session cases embedded DB में verify। Admin management operations को accidental lockout न दें।

### B07-R3-02 — managed account record गायब हो तो existing session allowed

**Source-confirmed fail-open branch; conditional।** `http.js:123` managed non-configured account session के लिए status query करता है; `!state.rows.length || status==='active'` access स्वीकारता है। Normal admin delete status update और session invalidation करता है, इसलिए routine delete bypass का दावा नहीं। External DB deletion/restore inconsistency में stale in-memory session missing account से गुजर सकती है। Plan: missing managed account reject, configured accounts को explicit अलग branch; active/blocked/deleted/missing के tests।

### B07-R3-03 — invalid server JSON shape HTTP error को network failure बनाती है

**VM fake-fetch से पुष्ट; मध्यम।** `06l-remote-adapter.js:34` JSON parse के बाद payload object guard नहीं। HTTP 403 + JSON null पर `payload.error` access throws, catch इसे `network`, status=0 बनाता है। वास्तविक authorization failure offline जैसा लग सकती है और caller retry/offline handling गलत हो सकती है। Plan: response shape validate, original HTTP status retain; null/array/scalar/non-JSON और valid errors test। Normal JSON API errors का contract सुरक्षित रखें।

### B07-R3-04 — malformed profile row whole list रोकता है

**VM से पुष्ट; मध्यम startup resilience।** `06m-database-profiles.js:9` outer array validate करता है, entries नहीं। `[null]` fixture पर property id TypeError। यह profile restore/picker/currentSession callers को रोक सकता है। Plan: per-entry schema validation, invalid entries की non-destructive diagnostics/quarantine; token/pending recovery या valid profiles को global reset से न मिटाएँ।

### B07-R3-05 — staging commit दो transaction boundaries में है

**Source-confirmed recovery boundary; confirmed defect नहीं।** `staging.js:57` verified snapshot transaction, फिर `service.apply`, फिर committed marker/chunk cleanup transaction। Apply durable हो और marker fail हो तो client failure पा सकता है, पर operation receipts retry identity देती हैं। Plan: fault injection after apply/before marker और concurrent retry; receipt मिलने पर exactly-once logical result और eventual chunk cleanup verify। इसे naive single wrapper transaction में न बदलें: service अपना client/transaction लेती है।

### B07-R3-06 — linked recovery identity केवल projectId से validate

**Source hardening candidate; conditional।** `06v-linked-review.js:344` journal.version और current link.projectId compare करता है। Folder engine `readLink` account `[instanceId,userId]` check करता है, जो महत्वपूर्ण protection है; journal validation स्वयं full scope fingerprint नहीं जाँचती। Account/server re-link और copied journals के सभी paths audit होने तक cross-account replay न घोषित करें। Plan: full scoped journal identity, backup/archive compatibility और old-journal migration परीक्षण।

### B07-R2-01 — duplicate transactions/identity helpers intentional contexts में हैं

Storage, staging, project-session, administration में BEGIN/COMMIT/ROLLBACK helpers हैं। Lease rows, project rows और staged uploads के lock scopes अलग हैं। Client profiles के scope में profile ID है, linked binding में instance/user और project lease में instance/user/project है। Plan: common transaction/error contract और documented scope types; केवल repetition देखकर locks/scopes combine न करें।

### B07-R1-01 — safe removal मंजूर नहीं

Operation receipts, staged committed headers, released lease fence, linked backups, review journals, schema compatibility और offline pending work recovery आवश्यक हैं। Keep। Old session fence expired होने पर भी row बनाए रखना delayed old writes रोकने का intentional design है।

## सुरक्षा contracts जो मिले

- Remote URLs credentials/query/fragment reject करती हैं; remote HTTPS और localhost HTTP rule है; fetch token header, credentials omit, redirect error, timeout/abort और disconnect guards रखता है।
- Profile resume instance/user identity verify करता है; disconnect epoch in-flight reconnect से बचाता है; remove pending working-store edits रोकता है।
- Folder link account/server bind है; downloads source metadata/text recheck और verified backup बनाते हैं; removal old TXT को recovery के लिए रखता है। Web Locks unavailable होने पर folder sync reject करता है।
- Review apply capture fingerprint/revision दोबारा जाँचता है, archive और pending journal पहले लिखता है; uncertain errors recovery pending रखती हैं।
- Server session writes project lock/fence से takeover के साथ serialize होती हैं; released fence को delete नहीं किया जाता। Staging checksum/declared bytes/chunk count और upload quota जाँचती है।

## File/system map

ये reviewed responsibility groups हैं, final PROJECT.md counts नहीं।

| फ़ाइल | समूह | स्थिति |
|---|---|---|
| 06l-remote-adapter.js | transport/errors; identity; paged read; staged dispatch | partial; exhaustive staging/client APIs बाकी |
| 06m-database-profiles.js | list/connect; resume/epochs; remove/pending guard | targeted source reviewed |
| 06o-database-editor.js | cloud save/identity dependency | सीमित dependency reads; पूर्ण समीक्षा नहीं |
| 06q-folder-sync.js | account/lease; safe local download; lock/review dispatch | partial |
| 06v-linked-review.js | prepare/apply/recover journal identity | partial; full merge model बाकी |
| server/src/storage.js | authorize; manifest/read/apply/delete boundaries | partial; every operation बाकी |
| server/src/staging.js | begin/chunk; checksum/commit/retry — 2 groups | full source reviewed; failure injection बाकी |
| server/src/project-sessions.js | authorize/lock; acquire/renew/release fence — 2 groups | full source reviewed |
| server/src/http.js | session/account authorization; route dispatch | partial |
| server/src/cloud-administration.js | block/status dependency | partial; complete admin review बाकी |

## Verification

Client/mocked checks: `node --test tests/remote-adapter.test.js tests/database-profile-resume.test.js tests/profile-workspace-unlink.test.js tests/linked-review-model.test.js tests/linked-review-gate.test.js tests/linked-review-verification.test.js tests/folder-sync-performance.test.js server/tests/limits.test.js`: **17/17 pass**।

Isolated embedded PGlite: `node --test server/tests/project-links.test.js server/tests/recent-projects.test.js`: **2/2 pass**। Total 19/19; failures/skips 0। No real PostgreSQL/Docker/live cloud tests चले। Embedded tests actual persistent user DB नहीं छूते। Source-predicate probe full authorization integration proof नहीं है।

Remaining: blocked access integration, role/account edge cases, every storage operation, staged uncertain-commit fault injection, live linked conflicts/recovery और multi-device race। Historical regression सिद्ध नहीं। No product fix/removal applied। अगला remaining pages/CSS/config coverage batch; पुराने unresolved findings और partial modules की सूची खुली रहेगी।
