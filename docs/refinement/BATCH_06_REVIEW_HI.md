# बैच 06 — Import और promote

तिथि: 2026-12-10। Product code/config और user data नहीं बदले। [छह source hashes और probes](BATCH_06_EVIDENCE.json); reproduce: `node scripts/refinement-batch06.mjs`। केवल VM/byte-array fixtures उपयोग हुए।

## दायरा

Targeted deep review: advanced split helpers; advanced promote validation/stale-plan checks; text file/DOCX parsing और raw draft creation; progress/cancel/recovery orchestration; local batch promotion; shared naming-file-safety import/promotion journals और durable commit order। सभी बड़े modules के clipboard, trash, merge, UI तथा cloud transaction internals की पूरी समीक्षा नहीं हुई। `05a-advanced-import-splitting.js` split helper paths पढ़े गए; complete module semantics verified नहीं हैं।

## Findings

### B06-R3-01 — raw import में source project ownership guard नहीं

**Source-confirmed gap; मध्यम/उच्च conditional risk।** `06-text-import.js:274` draft को current global array में push करता है और async `writeDraftToLocalFile(index, sourceText)` बुलाता है। Advanced workflow के विपरीत captured project handle/generation guard नहीं है। File read में `textImportState !== importState` check है, जो modal state बदलने से बचाता है; same modal state रहते project switch होने की identity नहीं।

Write failure catch केवल `chapterDrafts[index] === draft` होने पर removal करता है, मगर storage/render calls current globals पर हैं। वास्तविक cross-project write reproduce नहीं हुआ। Plan: operation में project/document identity capture, switching barrier और result apply guard; delayed read/write के दौरान project/tab change test।

### B06-R3-02 — raw import partial durable failure को पूर्ण rollback की तरह ले सकता है

**Source-confirmed ordering; conditional persistence risk।** Raw create draft catch array से draft हटाता है। `writeDraftToLocalFile` पहले TXT, फिर metadata write/read-back और optional rendering sync करता है। Later failure तक body/metadata durable हो सकती हैं; raw catch उन्हें disk पर rollback नहीं करता। इससे UI/browser snapshot और disk metadata अलग हो सकते हैं, या orphan TXT बच सकती है।

Plan: durable result और derived snapshot failure अलग पहचानें, या raw import को explicit recoverable batch दें। Failed metadata/failed cache sync/permission loss fixtures पर disk/runtime reconciliation जाँचें। Existing raw import behavior बिना tests बदलना नहीं।

### B06-R3-03 — DOCX ZIP local header bounds validation अधूरी

**VM से पुष्ट; निम्न/मध्यम।** `06-text-import.js:189` central-directory localOffset से DataView reads करता है; local header signature/bounds और compressed-data end की पूरी validation नहीं। Fixture localOffset=99 (100-byte array) पर RangeError मिला। Caller error पकड़ता है; crash या arbitrary file access का प्रमाण नहीं।

Plan: descriptive invalid-DOCX validation, entry/header bounds, supported method, truncated payload और parsererror checks। Unsupported ZIP features स्पष्ट reject हों।

### B06-R3-04 — DOCX expansion पर explicit size budget नहीं

**Source-confirmed limit absence; conditional memory/performance risk।** `file.arrayBuffer()` पूरा file पढ़ता है; deflate stream का पूरा result `Response.arrayBuffer()` में आता है। Reviewed path में compressed/uncompressed size budget या bounded cancellation नहीं मिला। बड़े input से memory/UI pressure हो सकता है; stress payload नहीं चलाया।

Plan: user-facing input/expanded-text budgets, progress/cancel और useful failure message; typical large Hindi manuscripts को अनावश्यक reject न करें। Runtime-specific safe limits performance measurement के बाद तय हों।

### B06-R3-05 — split boundary punctuation को अगले भाग में छोड़ सकती है

**Helper probe से पुष्ट; कम severity editorial quality।** Auto split minimum word-end पर fallback करता है। Fixture lookahead=0, limit=1 और `one, two three four` से parts `one`, `, two`, `three`, `four` मिले। Production defaults बड़े हैं; normal UI में इस exact condition की reachability/quality अलग जाँचें। Text punctuation खोई नहीं, placement बदली।

Plan: punctuation/newline boundary contract और small-limit/long-sentence fixtures; word conservation, punctuation order और remainder fidelity जाँचें। Silent punctuation deletion न करें।

### B06-R3-06 — promotion journal प्रारंभिक write failure recovery अस्पष्ट

**Source-confirmed gap; conditional।** `06aa-naming-file-safety.js:269` promotion में पहली `saveJournal()` inner try के बाहर है। Partial journal write/read-back fail होने पर import path जैसा disposable initial-journal cleanup नहीं मिला। Reopen recovery malformed journal parse पर block हो सकती है। No real failure injected। Plan: pre-mutation journal failure cleanup/quarantine, original files untouched होने का प्रमाण और readable recovery path। Valid prepared journal को blindly delete न करें।

### B06-R2-01 — simple/advanced/cloud import commit contracts अलग

Raw import direct draft writer, advanced import `commitTextImport`, ordinary batch promotion `commitPromotion`, cloud import remote transaction उपयोग करते हैं। Common validation/normalization संभव है, पर durability/cancel semantics अलग हैं। Plan: shared operation result (`committed`, recovery pending, auxiliary failure) और identity contract पहले परिभाषित करें; सभी implementations को एक बड़े helper में तुरंत merge न करें।

### B06-R1-01 — removal मंजूर नहीं

Remainder draft paths, consumed source deletion journals, duplicate-title checks, generated-plan staleness checks, cancellation checkpoints और rollback retry UI safety systems हैं। Keep। Journal और ordinary naming writer अलग guarantees देते हैं, duplicate मानकर न हटाएँ।

## मिले हुए सुरक्षा contracts

- Advanced workflow in-flight autosave का इंतजार करता है, buffer flush और source draft ID/path validation करता है; project checkpoint और cancellation checks हैं।
- Text import journal previous files capture करता है; every target write read-back verified है; consumed source deletion reversible batch में है। Cancel during final journal write भी rollback checkpoint से गुजरता है।
- Ordinary promotion destination documents, naming, draft metadata और manifest durable करने के बाद source cleanup करता है; cleanup failure committed journal से reopen पर retry हो सकती है।
- Batch promotion lazy draft body load और duplicate title validation snapshot/mutation से पहले करता है। Postcommit UI failure को “saved; reload” message मिलता है।
- Advanced rollback incomplete होने पर journal और retry recovery रहते हैं। इनके exhaustive failure tests अभी बाकी हैं।

## File/system map

Reviewed groups हैं, final verified totals नहीं।

| फ़ाइल | समूह | स्थिति |
|---|---|---|
| 05-advanced-draft-promote.js | plan validation/staleness; apply dispatch | partial; preview/UI और सभी split functions बाकी |
| 05a-advanced-import-splitting.js | custom/auto split; remainder handling | targeted helpers |
| 05b-text-import-progress.js | progress/cancel; preparation; durable batch; rollback/retry | targeted source reviewed; browser pending |
| 06-text-import.js | file/DOCX parser; raw import; async modal state | partial; drop/UI branches बाकी |
| 01i-draft-promote-smart-clipboard.js | batch promote/identity/title/commit order | partial; clipboard/trash/merge पूरा नहीं |
| 06aa-naming-file-safety.js | journal import/promotion/recovery/verification | partial; full naming serialization/legacy migration बाकी |

## Verification और शेष काम

`node --test tests/draft-batch-promotion.test.js tests/cloud-batch-promotion.test.js tests/draft-operation-progress.test.js tests/draft-merge-safety.test.js tests/merge-snapshot-options.test.js`: **16/16 Node test entries pass**, failures/skips 0। Audit script syntax valid। Tests पूरे advanced import rollback/browser UX का प्रमाण नहीं; searches में इन tests से explicit `commitTextImport/recoverTextImport` coverage नहीं मिला।

Pending: वास्तविक browser cancel during write, journal crash/reopen, partial filesystem failures, DOCX tables/textbox fidelity, source/remainder conservation और cloud transaction integration। Historical regression सिद्ध नहीं। No product fix/removal applied। अगला planned batch cloud/linked/server; पिछले unresolved editor/facts/library findings खुले रहें।
