# बैच 09 — तीन प्राथमिक findings का isolated verification

तिथि: 2026-12-10। Product code/config, real projects और running services नहीं बदले। [प्रमाण और source hashes](BATCH_09_EVIDENCE.json)। Script: `node scripts/refinement-batch09.mjs`। पाँच scenarios में assertions सफल; syntax check सफल। यह नए focused probes हैं, पूरे test suite का rerun नहीं।

## B09-R3-01 — facts saving finding पुष्ट

B05-R3-01 की isolated integration पुष्टि हुई। Actual `projectDetailsPersistFacts → projectDetailsPersistEditedManifest → writeProjectManifest → projectManifestForStorage` functions VM में execute हुए। Dedicated facts module इस HTML पर load नहीं होता, इसलिए fixture window पर वह absent रखा। Fake filesystem में पहले `Story_Facts.json` old fact के साथ था। Normalizers identity stubs और file I/O Map-backed थे; यह पूर्ण DOM/browser test नहीं।

दो scenarios:

| कार्रवाई | Save result | Browser copy | Dedicated file reload |
|---|---|---|---|
| Fact edit और pin=true | resolved | new fact/pin=true | old fact/pin=false |
| सभी facts हटाना | resolved | empty array | old fact retained |

दोनों में saved manifest से facts strip हुईं और dedicated file unchanged रही। अतः यह केवल missing-import observation नहीं: current save chain के fixture execution में durable facts update नहीं हुआ। कोई वास्तविक fact नष्ट नहीं किया। Fix अभी नहीं लगाया। आगे dedicated reader/writer के साथ full normalizers और reload/browser round-trip, legacy migration, failure rollback और pin-only flow चाहिए।

## B09-R3-02 — metadata failed read rewrite पुष्ट

B02-R3-01 की पुष्टि actual `readDraftsDataFromProject` तथा `writeDraftsDataToProject` जोड़ी से की। Fake disk पर metadata में original draft और TXT body मौजूद रखी। First read ने SyntaxError या transient NotAllowedError throw किया; subsequent write/read-back allowed रहे। Initial runtime `chapterDrafts=[]` था।

दोनों cases में reader resolved हुआ, metadata `{drafts:[]}` से replace हुई और original TXT body बची रही। यह metadata/index replacement है, TXT deletion नहीं। Real persistent permission denial में write भी fail हो सकती है; उस अलग condition से इस transient/read-only failure का risk समाप्त नहीं होता।

सीमा: SyntaxError fixture read helper से inject किया गया, actual malformed JSON parser नहीं; current catch हर error को वही path देता है। Normalizers/projection simplified fixtures हैं। वास्तविक browser corruption/permission failure नहीं चलाया। Missing-file initialization और normal successful read इस script में अलग controls नहीं; existing behavior tests और भविष्य के regression suite में जोड़ना है। Fix नहीं लगाया।

## B09-R3-03 — blocked API bypass finding वापस ली

**B07-R3-01 का public API bypass निष्कर्ष गलत था।** पिछली समीक्षा में `http.js` का route-level guard छूट गया। वह `segments.length > 4` project/document routes पर project की admin_blocked स्थिति पढ़ता है; non-admin access पर 404 देता है। Shared `authorize` में flag न होना सही observation है, लेकिन अकेले उससे HTTP bypass निकालना गलत था। B07 report में correction जोड़ी गई।

इस बार actual migrations, storage और HTTP handler disposable **in-memory PGlite** पर चले; owner/outsider fixture tokens और ephemeral loopback server उपयोग हुए।

| Scenario | Result |
|---|---|
| Block से पहले owner manifest | 200 |
| Block से पहले outsider manifest | 403 |
| Block के बाद owner project list | 200, empty projects |
| Block के बाद owner manifest | 404 |
| Block के बाद outsider manifest | 404 |
| Block के बाद owner project.update request | 404 |
| Stored title/blocked flag | Original / true; अपरिवर्तित |

इससे reviewed ordinary owner read/write routes की रोक पुष्ट हुई। All admin roles, all document/staging/session routes या direct internal service callers की exhaustive certification नहीं। Future refactor में HTTP guard के बिना shared service expose न करें; defense-in-depth एक design consideration है, अभी confirmed vulnerability नहीं।

पहली probe run ने गलत अपेक्षित status और गलत initial write route के कारण assertions fail किए; route और expectations source से सही किए गए। Final run सभी assertions के साथ pass है। असफल assertions product regression नहीं थे।

## Scope और अगला काम

No live DB URL उपयोग हुआ; script configured LEKHAK_TEST_DATABASE_URL मिलने पर रुकती है। PGlite में कोई persistent directory नहीं दी गई; listener और DB finally में बंद हुए। Normal production server, local project folders और credentials नहीं छुए।

अब प्राथमिक जोखिम: durable facts writer integration और failed metadata read preservation। Next review-only batch: sibling-tab folder mutation safety, delayed raw-import ownership और same-realm save/switch race। Product fixes अभी शुरू नहीं किए गए हैं।
