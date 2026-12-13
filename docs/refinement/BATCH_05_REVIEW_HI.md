# बैच 05 — Naming और project details

तिथि: 2026-12-10। Product code/config/data में कोई बदलाव नहीं। [Source hashes और probes](BATCH_05_EVIDENCE.json); reproduce: `node scripts/refinement-batch05.mjs`। केवल fake cache/IndexedDB और VM उपयोग हुए।

## दायरा

Matcher पूरा पढ़ा गया; scan policy और scan-memory पूरे source पढ़े गए। Deep-scan source में authoritative reads, batching/structure checks; scan controller में matching, project guard और persistence; project-details के चार modules में term matching, mention cache/view models, fact persistence, refresh/tab loading और manifest save paths की targeted deep review हुई। Alias editing/portable transfer, हर graph/UI branch और full source-promotion repair अभी reviewed नहीं हैं। बड़े modules को पूरा verified नहीं माना गया।

## Findings

### B05-R3-01 — project-details fact edits का dedicated writer उपलब्ध नहीं

**Source integration gap पुष्ट; उच्च persistence risk।** `00c-details-facts-graphs.js:140,150` fact/pin data manifest persistence को देते हैं। `00d-details-tabs-browsers.js:623` local folder हो तो `writeProjectManifest(nextManifest)` await करता है। Foundation `projectManifestForStorage:808` `metadata.facts` हटाता है; dedicated facts write optional `LmFactsPanelData.writeProjectData` पर निर्भर है। `project-details.html` `00c-facts-panel-data.js` load नहीं करता। Static probe ने ये तीनों स्थितियाँ पुष्ट कीं।

इस पेज पर normal local save path से fact edits browser state में दिख सकती हैं लेकिन dedicated facts file तक जाने वाला writer नहीं मिलता। वास्तविक user project पर save/reload नहीं किया, data loss का incident घोषित नहीं। योजना: facts के canonical read/write service को details page में explicit dependency दें; rename/pin, empty facts, existing dedicated file और legacy manifest migration को isolated folder में round-trip जाँचें। केवल manifest से facts stripping हटाना उचित fix नहीं।

### B05-R3-02 — mentions cache content/name freshness नहीं जाँचता

**VM से पुष्ट; मध्यम।** `00b-details-document-names.js:489` cached entry को ID/name से ढूँढकर rows/number होने पर स्वीकारता है; source hash, aliases/name signature या current document set का validation नहीं। Fixture में entry rename और documents=[] के बावजूद old total=9, rows=0 और fresh scans=0 रहे। Missing current document के लिए cached row का fallback object भी बन सकता है।

योजना: project identity + source versions + naming/alias signature का cache contract; changed/removed docs और renamed names invalidate/recompute हों। Cached count derived data है, canonical naming metadata न बदलें।

### B05-R3-03 — Names/Facts refresh पुराने in-memory documents से scan करता है

**Source-confirmed ordering; conditional stale result।** `00d...:1` notes refresh `projectDetailsCurrentState.documents` से counts पुनः बनाता है; वह documents refresh का `projectDetailsLoadState()` नहीं बुलाता। Notes tab force भी mentions cache reload करता है, document source reload नहीं। दूसरे editor में text बदलने के बाद refresh stale snapshot गिन सकता है। Actual multi-window browser run नहीं हुआ। योजना: स्पष्ट fresh-source reload/versions और scan generation guard; केवल spinner/cache reset को authoritative scan न मानें।

### B05-R3-04 — canonical Unicode equivalence matcher में नहीं

**VM से पुष्ट; मध्यम Hindi correctness।** `04aa-naming-matcher.js:5` whitespace clean करता है, NFC नहीं। Precomposed `क़ाम` बनाम equivalent `क़ाम` match=false; exact original spelling=true। Scan-source fallback NFC करता है, जिससे asymmetry संभव है। योजना: दोनों नाम और scan text की consistent normalization; display spelling और source offsets सुरक्षित रखें। Nukta, aliases, composed/decomposed text, boundary और count fixtures जोड़ें।

### B05-R3-05 — optional scan-memory open failure के बाद retry नहीं

**VM से पुष्ट; निम्न/मध्यम।** `00fb-naming-scan-memory.js:5` cached database Promise reject होने पर reset नहीं होती। दो `create()` calls, first fake open failure पर openAttempts=1 रहा। Memory read exception पकड़ी जाती है इसलिए cache unavailable होने पर scan गणना चल सकती है; data corruption का प्रमाण नहीं। `onblocked`, open/transaction timeout और version-change close भी नहीं मिले। Plan: retryable lifecycle और bounded optional-cache wait; cache failure से naming scan indefinite block न हो।

### B05-R2-01 — details और naming matcher के semantics अलग

Details fresh mention counts `entry.name` लेते हैं (`00b...:489`; refresh भी), shared matcher aliases को include और overlap deduplicate करता है। Details के raw/safe/deep modes में boundaries भी अलग हैं। Source differences पुष्ट हैं; UI में intentional find-mode behavior भी हो सकता है। योजना: “primary-name appearances”, “all aliases” और find highlighting के contracts पहले अलग स्पष्ट करें; उसके बाद shared matching core/explicit mode चुनें। Existing preview/highlight behavior को silently न बदलें।

### B05-R3-06 — source guard local folder identity नहीं पकड़ता, caller guard बचाव करता है

**Source-level hardening candidate; confirmed cross-project write नहीं।** `03aa...buildTextIndex:31` database project ID और document id/path structure compare करता है; local folder handle capture नहीं। समान structure वाले local folder switch के बीच helper खुद switch न पहचान पाए। Main controller `03c...` scanProject (DB ID या folder handle) को reads के बाद और persistence से पहले जाँचता है। इस सुरक्षा को preserve करें। Plan: helper में captured source context और सभी helper callers की audit; user-visible regression घोषित नहीं।

### B05-R1-01 — कोई safe removal candidate मंजूर नहीं

Scan-memory optional derived cache है लेकिन performance कार्य करती है। Limited-scan conditions, source hashes, alias overlap suppression, legacy categories और facts migration compatibility सुरक्षित रखनी हैं। Details term matching और naming matcher को केवल समान दिखने पर duplicate मानकर हटाना अनुचित है।

## सकारात्मक contracts

- Shared matcher regex metacharacters escape करता है, Unicode letter/number/mark boundaries और aliases overlap handling रखता है। Alias fixture `Ram Rama Programme` का count 2 मिला।
- Scan-memory counts reuse के लिए content hash और naming signature जाँचती है; इस मजबूत contract को details cache में reuse पर विचार करें। Cache schema validation भी मौजूद है।
- Scan controller local source read errors की संख्या दिखाता है और main project guard रखता है; source repair में tolerated read errors को empty authoritative content मानने की पूरी mutation audit अभी बाकी है।
- Scope policy में all/recent/selected, drafts और unassigned choices हैं; limited scan को पूरे project का replacement मानना सुरक्षित नहीं। Existing scoped tests pass हैं।

## File/system map

Responsibility groups, final system counts नहीं।

| फ़ाइल | Reviewed groups | स्थिति |
|---|---|---|
| 04aa-naming-matcher.js | text/name prep; compiled matching/cache; overlap counts — 3 | full source reviewed |
| 00fa-naming-scan-policy.js | preferences; part/scope plan; policy UI — 3 | full source reviewed; browser pending |
| 00fb-naming-scan-memory.js | IndexedDB/file cache; signature/count reuse; optional save — 3 | full source reviewed |
| 03aa-naming-deep-scan-source.js | authoritative source; batched index/guards — 2 scoped groups | partial; repair mutation branches बाकी |
| 03c-naming-deep-scan-facts.js | matching; scan orchestration; persistence guards — 3 scoped groups | partial |
| 00a-details-foundation-documents.js | term/text reads, matching/preview contract | partial |
| 00b-details-document-names.js | mention cache/models; name document rows | partial |
| 00c-details-facts-graphs.js | fact/pin persistence; tab loading | partial; graphs/details UI बाकी |
| 00d-details-tabs-browsers.js | refresh; manifest persistence | partial; बाकी browser/UI flows लंबित |

Integration evidence के लिए project-details HTML और foundation/facts writer source targeted पढ़े गए; यह अन्य modules की full re-review नहीं है।

## Verification

`node --test tests/naming-scoped-scan.test.js tests/naming-scan-execution.test.js tests/naming-category-normalization.test.js tests/part-details-action-height.test.js`: **11/11 Node test entries pass**, failures/skips 0। Fake IndexedDB failure probe की warning expected है; real browser failure नहीं।

Real details facts save/reload, source edits के बाद refreshed counts, alias UI, graphs और live deep-scan persistence बाकी हैं। Historical regression baseline से सिद्ध नहीं। कोई product fix/removal लागू नहीं। अगला planned batch import/promote; ऊपर के high-risk facts persistence और stale-cache checks खुले हैं।
