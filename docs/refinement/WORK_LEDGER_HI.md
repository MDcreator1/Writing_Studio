# रिफाइनिंग कार्य-लेजर

## P1 — Cloud ownership, lease और staged retry

- [बदलाव और परीक्षण](FIX_CLOUD_OWNERSHIP_LEASE_RETRY_HI.md)। 30/30 checks पास। Missing account, lease loss, transfer और commit के बाद staged retry के परिणाम दर्ज हैं।

## P1 — News folder save और project creation recovery

- [बदलाव और परीक्षण](FIX_NEWS_PROJECT_RECOVERY_HI.md)। 39/39 checks पास। Folder write failure की सही स्थिति और उसी session में सुरक्षित creation retry सत्यापित हुई।

## P1 — Markdown recovery और cache reset

- [बदलाव और परीक्षण](FIX_MARKDOWN_CACHE_RECOVERY_HI.md)। 27/27 checks पास। Markdown native save और recovery acknowledgement अलग हैं। Disk reload failures पर reset retry संदेश देता है।

## P1 — Raw import और promotion recovery

- [Commit, recovery और status परिणाम](FIX_IMPORT_PROMOTION_RECOVERY_HI.md)। 38/38 संबंधित checks पास। Raw import की TXT और metadata साथ commit होती हैं। Committed cleanup failure अलग दर्ज होता है और reopen पर retry होता है।

## P1 — Save और raw-import ownership

- [बदलाव और regression evidence](FIX_SAVE_IMPORT_OWNERSHIP_HI.md)। 21/21 checks पास। Project और document switching के दौरान stale metadata, status और navigation रुके। पहले से शुरू हुई body write captured folder पर पूरी हो सकती है।

## P1 — Sibling-tab folder guard

- [Folder move/delete रोक](FIX_SIBLING_TAB_FOLDER_GUARD_HI.md)। 63/63 संबंधित checks पास। Guard एक ही tab host के project records को देखता है।

## दूसरा P0 सुधार

- [Draft metadata read safety](FIX_DRAFT_METADATA_READ_HI.md)। केवल missing-file lookup नई खाली metadata शुरू करता है। Failure fixtures में metadata और TXT सुरक्षित रहे। 17/17 संबंधित checks पास।

## पहला P0 सुधार

- [Facts saving और recovery](FIX_FACTS_PERSISTENCE_HI.md)। Dedicated file में edit, pin और empty list का reload सत्यापित। Corrupt/denied fixtures के मूल bytes सुरक्षित रहे।

## बैच 17

- [Commands, tests, config और docs reconciliation](BATCH_17_REVIEW_HI.md) और [245-file PROJECT.md](../../PROJECT.md)।
- Root suite 259/259 पास। Backend का 22/22 embedded परिणाम बैच 14 से लिया। मूल 225 code hashes समान।
- Browser harness shared output और live test DB env switch दर्ज। Runtime और पूर्ण semantic review की बाकी सीमाएँ रजिस्टर में हैं।

## बैच 16

- [Browser/CSS समीक्षा](BATCH_16_REVIEW_HI.md) और [22 observations](BATCH_16_EVIDENCE.json)।
- 360 px emulation पर News और AI layout viewport विस्तार दर्ज। Sign-in input और Escape focus return देखे। Actual keyboard, nested editor और overlay geometry की सीमाएँ रिपोर्ट में हैं।

## बैच 15

- [बाकी pages और shared UI समीक्षा](BATCH_15_REVIEW_HI.md)। दो VM scenarios और 45 Node checks पास।
- News folder failure का गलत cloud status और overview fallback state पुष्ट। Project creation recovery, AI callbacks और UI focus/animation lifecycle के source risks दर्ज।

## बैच 14

- [Server operations और migrations समीक्षा](BATCH_14_REVIEW_HI.md)। Embedded server suite 22/22 पास।
- Transfer के बाद link owner और staging marker failure के बाद session बदलने की स्थितियाँ source findings हैं। इनके अलग fixtures बाकी हैं।

## बैच 13

- [Storage और repository की बची समीक्षा](BATCH_13_REVIEW_HI.md)। दो VM scenarios और 17 Node tests पास।
- Cache reset में समय से पहले success और delayed settings load का target drift पुष्ट। Sync identity, working-store और Markdown recovery की बाकी जाँच दर्ज।

## बैच 12

- [Naming और Project Details की बची समीक्षा](BATCH_12_REVIEW_HI.md)। चार isolated scenarios और 8 Node tests पास।
- Corrupt facts fallback rewrite, valid-empty facts control, equivalent Hindi alias और incomplete source-repair guard दर्ज। Transfer ownership, graph counts और cache invalidation के source findings भी दर्ज।

## बैच 11

- [Core editor की बची समीक्षा](BATCH_11_REVIEW_HI.md)। चार VM checks और 35 Node tests पास।
- Processing worker entity handling, Hindi name boundaries, virtual selection continuation और autoscroll no-op पुष्ट। Undo/redo और Hindi IME के browser follow-ups दर्ज।

## 2026-12-10 — बैच 10

- [Folder mutation/import/save ownership isolated review](BATCH_10_REVIEW_HI.md), [छह scenarios और चार source hashes](BATCH_10_EVIDENCE.json)।
- 6 controlled scenarios assertions और 38/38 existing Node checks pass। Product/config/real data changes शून्य।
- Sibling host record के बावजूद fake recursive deletion पहुँची; current-page control blocked। Delayed import body A/metadata context B; save stage A/current writer B drift पुष्ट।
- कोई B-body overwrite या user data loss सिद्ध नहीं; full UI barriers, hidden snapshot saves और real browser interleavings बाकी। No fix applied।

## 2026-12-10 — बैच 09

- [Independent isolated verification](BATCH_09_REVIEW_HI.md), [पाँच scenarios का evidence](BATCH_09_EVIDENCE.json)। All final assertions/syntax pass; product/config/data changes शून्य।
- Facts edit/delete durable mismatch और failed draft metadata read replacement fake disk पर पुष्ट।
- **B07 blocked API bypass दावा वापस लिया:** actual HTTP guard मिला; embedded DB/API read/write 404, data unchanged। B07 में correction दर्ज।
- अगले priorities में blocked bypass fix न रखें; उसका earlier high-risk estimate superseded है। सारे पुराने reports/index references इस correction के संदर्भ में पढ़ें।
- अगला review-only batch: folder/tab mutation और import/save document identity।

## 2026-12-10 — Coverage reconciliation

- [225-file coverage index](COVERAGE_INDEX_HI.md), [remaining review priorities](REMAINING_REVIEW_PLAN_HI.md) और JSON index बनाए।
- 18 explicit full-source claims; 45 partial/mentioned; 26 structural; 74 unreviewed; 1 snapshot; 61 test-source-unreviewed। 64 finding headings bugs की संख्या नहीं।
- सभी 225 baseline hashes same। Product code/config/data नहीं बदले। इस documentation-only चरण में suites दोबारा नहीं चलाए।
- अगला batch 09: facts durable save, blocked authorization और failed metadata-read preservation के independent isolated reproductions; fixes अभी नहीं।

## 2026-12-10 — बैच 08

- [Remaining pages/CSS/coverage समीक्षा](BATCH_08_REVIEW_HI.md), [26 CSS structural records और evidence](BATCH_08_EVIDENCE.json)। Product/config/user-data changes शून्य।
- Focused tests 33/33 pass। VM में AI overview cross-project cache mixing पुष्ट; simulated audit results, News destination/error fallback और visual coverage gaps दर्ज।
- CSS inventory/computed review अलग हैं: हर selector verified नहीं। आठ batches के बाद भी बड़े modules partial और कई files unreviewed हैं; final PROJECT.md अभी अधूरा रखना उचित है।
- अगला coverage reconciliation index + बचे semantic reviews; prior high-risk findings/failure-path checks खुले हैं। No fix/deletion applied।

## 2026-12-10 — बैच 07

- [Cloud/linked/server समीक्षा](BATCH_07_REVIEW_HI.md), [दस hashes और probes](BATCH_07_EVIDENCE.json)। Product/config/user-data changes शून्य।
- Tests: 17 client/mock + 2 embedded DB = 19/19 pass। No live DB/server modification।
- प्रमुख findings: shared authorization में blocked flag अनुपस्थित; missing managed-account fail-open; null API payload status misclassification; malformed profile entry। Staging और linked journal recovery follow-ups दर्ज।
- Project-sessions/staging source reviewed; बड़े sync/editor/server modules partial हैं। No deletion/fix applied।
- अगला remaining pages/CSS/coverage; सभी पुराने unresolved checks और partial reviews बने रहेंगे।

## 2026-12-10 — बैच 06

- [Import/promote समीक्षा](BATCH_06_REVIEW_HI.md), [छह source hashes और isolated probes](BATCH_06_EVIDENCE.json)। Product/config/user-data changes शून्य।
- संबंधित tests 16/16 pass। Malformed ZIP RangeError और punctuation split fixture पुष्ट; raw import identity/partial-commit तथा journal startup failure source risks दर्ज।
- बड़े modules targeted/partial reviewed; exhaustive cancel/recovery, browser DOCX और cloud transaction checks बाकी। कोई deletion/fix नहीं।
- अगला cloud/linked/server; पहले batches के unresolved findings बरकरार।

## 2026-12-10 — बैच 05

- [Naming/project-details समीक्षा](BATCH_05_REVIEW_HI.md), [नौ source hashes और probes](BATCH_05_EVIDENCE.json)। Product/config/user-data changes: शून्य।
- संबंधित tests 11/11 pass। VM: Unicode matcher mismatch, stale mentions count, failed cache-open non-retry पुष्ट। Static integration: project-details dedicated facts writer missing जबकि manifest facts strip होती हैं।
- Full-reviewed: matcher, scan policy, scan-memory; बाकी बड़े naming/details modules targeted/partial।
- प्राथमिक pending verification: facts edit durable save/reload, mention cache freshness, alias semantics और source-repair mutation safety। No fix/deletion applied।
- अगला import/promote batch; पुराने unresolved editor/session/storage checks बने रहेंगे।

## 2026-12-10 — बैच 04

- [Core editor/Hindi/history/virtual समीक्षा](BATCH_04_REVIEW_HI.md), [आठ source hashes और probes](BATCH_04_EVIDENCE.json)।
- Product/config/data changes: शून्य। संबंधित tests: 38/38 pass।
- VM-confirmed: NFC caret offset mapping, failed undo पर history index advance, invalid numeric entity पर worker error।
- Source follow-ups: stale composition callback, synchronous postMessage cleanup, worker/main whitespace parity और same-realm save ownership। No removal/fix applied।
- सभी बड़े editor modules targeted/partial-reviewed; processing-worker semantic review और real IME/browser/virtual selection checks शेष।
- अगला naming/details; पुराने unresolved checks को complete न मानें।

## 2026-12-10 — बैच 03

- [Library/tabs/session समीक्षा](BATCH_03_REVIEW_HI.md), [चार source hashes और VM probes](BATCH_03_EVIDENCE.json)।
- Product/config/data changes: शून्य। संबंधित Node checks: 99/99 pass।
- पुष्ट probes: malformed saved-tabs register failure; existing lease borrow heartbeat loss में immediate listener notification नहीं।
- Source risks: library move/delete में sibling-tab guard नहीं; native identity check unbounded; recents pending payload validation। No deletion/fix applied।
- तीन tab/session modules fully source-reviewed; विशाल library module partial-reviewed। Browser/native-folder/real takeover checks बाकी।
- अगला core editor batch; B02 conclusion scope और same-realm save/switch identity अभी खुले प्रश्न हैं।

## 2026-12-10 — बैच 02

- [Storage/settings समीक्षा](BATCH_02_REVIEW_HI.md), [evidence और आठ source hashes](BATCH_02_EVIDENCE.json)।
- Product changes: शून्य। Focused baseline: 14/14 Node test entries pass। Mock probes से draft read error के बाद rewrite attempt और numeric-null fallback पुष्ट।
- प्रमुख जोखिम: draft metadata failed read पर overwrite attempt; handle-delete abort/timeout gap; conclusion identity scope; partial settings persistence। कोई fix/removal नहीं किया।
- Source-reviewed और partial-reviewed boundaries रिपोर्ट की file table में स्पष्ट हैं; बाकी functions को reviewed नहीं मानना है।
- अगला: library/tabs/session; conclusion scope और save/document-switch identity follow-up। Final PROJECT.md अभी लंबित।

## 2026-12-10 — बैच 01

- [समीक्षा और findings](BATCH_01_REVIEW_HI.md), [reproducible evidence](BATCH_01_EVIDENCE.json)।
- Product files/config changes: शून्य। Tests: 13/13 focused checks pass; structural/API probes रिपोर्ट में।
- स्तर 1: कोई deletion मंजूर नहीं। स्तर 2: auth hash contract candidate, context differences सुरक्षित रखने हैं। स्तर 3: docs/config/auth/schema/listen findings और Home boot investigation दर्ज।
- Source snapshot: inventory.json hashes और HTML evidence hashes। Source बदले तो संबंधित findings दोबारा जाँचें; inventory regenerate करना review completion नहीं है।
- अगला batch: storage/settings ownership, normalization, working document state, restore/autosave। पूरे HTTP routes, cloud-administration module और page handlers अभी reviewed नहीं।
- सभी file entries के verified होने पर final PROJECT.md बनेगा; अभी FILE_REGISTER का लंबित status जानबूझकर review completion का दावा नहीं करता।
