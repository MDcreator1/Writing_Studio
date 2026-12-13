# बैच 04 — Core editor, Hindi input, history और virtual pipeline

तिथि: 2026-12-10। Product code/config/user data नहीं बदले। केवल audit script, evidence और documentation जोड़ी गई। [आठ source hashes और reproducible probes](BATCH_04_EVIDENCE.json)। Command: `node scripts/refinement-batch04.mjs`।

## दायरा और सीमा

यह targeted deep review है। Hindi module में code-point classification, logical insertion/deletion, NFC normalization और composition/input listeners; history foundation में storage/identity, snapshot capture/grouping/reset और pending input; history controller में restore/undo/redo; pipeline में input bridge, buffer commit/flush, sequence checks और virtual document lifecycle पढ़े गए। Worker lane `01g-trash-drafts-virtualization.js:989` और HTML bridge worker dependency के रूप में पढ़े गए। Editor init listener ordering भी जाँची गई।

विशाल modules की बाकी focus/autoscroll/UI/virtual-selection branches पूरी reviewed नहीं हैं। `editor-processing-worker.js` का hash scope में है, पूरा semantic review नहीं हुआ। Hash का होना review completion का प्रमाण नहीं। Real browser/IME event ordering, caret geometry और worker-crash recovery अभी pending हैं।

## Findings

### B04-R3-01 — NFC normalization के बाद caret का पुराना UTF-16 offset

**VM probe से पुष्ट; मध्यम।** `00-hindi-unicode-input.js:931` text nodes NFC normalize करता है, फिर पुराने caret offset को केवल नई total length से clamp करता है। `क़ आगे` में पहले अक्षर के बाद offset 1 था; NFC `क़ आगे` में उसी logical position का offset 2 होना चाहिए, function 1 रखता है। Nukta/base के बीच caret आ सकता है। Mock helper से function behavior पुष्ट हुआ; real IME में दृश्य असर अभी नहीं जाँचा गया।

योजना: caret तक के normalized prefix/DOM mapping से position translate करें; cross-node और noncollapsed selections भी सुरक्षित हों। Test matrix: precomposed/decomposed nukta, conjunct, Latin/emoji prefix, selected range और composition completion। सारे text को blanket rewrite करके browser undo न तोड़ें।

### B04-R3-02 — delayed composition completion में document identity guard नहीं

**Source-confirmed gap; conditional risk।** Hindi module `compositionend:1001` requestAnimationFrame में repair, normalization और callback करता है। Closure editor element पकड़ता है, document generation नहीं; frame callback तक उसी element में दूसरा document आ सकता है। `canEdit()` repair को guard करता है, उसके बाद normalization फिर भी चलती है। Pipeline के async results में document sequence guard है; इस callback में समान guard नहीं।

योजना: composition start/end document identity और lifecycle generation capture, stale callback ignore; read-only और newer composition की state जाँचें। Browser test: compositionend के तुरंत बाद chapter/draft change, lock, undo, blur और hidden iframe। वर्तमान code से user text corruption reproduce नहीं हुआ; इसे confirmed data loss न मानें।

### B04-R3-03 — failed undo/redo restore पर index rollback नहीं

**Undo VM probe से पुष्ट; मध्यम conditional।** `01b-history-auto-scroll.js` undo में पहले index घटाता है, redo में पहले बढ़ाता है; restore false हो तो index वापस नहीं आता। Stub restore=false में undo result false, index 1 से 0 मिला। Normal valid-editor restore path pass हो सकता है; failure reachability actual UI में अलग जाँचनी है।

योजना: target index calculate करें, सफल restore पर commit; thrown restore और virtual initialization failure में consistent history state रखें। Missing editor, failed selection recovery, beginning/end limits और repeated undo/redo जाँचें।

### B04-R3-04 — worker entity decoder invalid Unicode scalar पर task fail करता है

**Worker VM से पुष्ट; निम्न/मध्यम।** `editor-html-bridge-worker.js` `decodeEntities()` finite number को `String.fromCodePoint()` देता है, Unicode upper bound नहीं जाँचता। `<p>&#99999999;</p>` virtual load पर `ok:false`, `Invalid code point 99999999` मिला। Worker error response देता है; process crash या missing whole document का दावा नहीं। Pipeline में fallback मौजूद है; end-to-end fidelity अभी अप्रमाणित है।

योजना: HTML numeric-reference decoding contract तय करें; out-of-range/surrogate/zero को browser behavior के अनुरूप handle करें। Valid named/numeric entities, encoded angle brackets और Hindi round-trip सुरक्षित रहें।

### B04-R3-05 — synchronous postMessage failure की pending cleanup delayed

**Source-confirmed cleanup gap; conditional।** `01g...:989` lane pending entry/timer register करके postMessage करता है। Structured-clone या अन्य synchronous postMessage throw होने पर Promise reject होगा, लेकिन pending entry और timer तुरंत हटाने वाला catch नहीं है; timeout बाद worker restart कर सकता है। यह unsupported payload के कारण होने वाला path है; normal payload पर failure reproduce नहीं किया गया।

योजना: postMessage failure पर संबंधित entry/timer साफ करें, original error रखें; cancelPrevious और अन्य in-flight jobs के contracts अलग जाँचें। Timeout/restart logic को dead code न मानें।

### B04-R3-06 — save flush में await के बाद ownership follow-up आवश्यक

**Investigation; cross-document overwrite सिद्ध नहीं।** `01h...:985` flush current bridge/analysis await करके latest global buffer commit करता है; function स्वयं starting document identity capture नहीं करता। Result handlers में sequence/version checks और reset buffer में invalidation हैं, जो महत्वपूर्ण safeguards हैं। B02/B03 का same-realm switch प्रश्न तभी बंद होगा जब सभी callers की switch barrier और save target capture साथ जाँचें।

योजना: delayed worker + save + chapter/draft switch simulation; assert body/title/path और saved indicator हमेशा उसी identity/generation से जुड़े हों। अलग retained iframe activation अपना realm रखती है, उसे same-realm switch का bug न मानें। कोई working save path अभी नहीं बदला।

### B04-R2-01 — text conversion और fallback parity

Foundation HTML-to-text, Hindi logical text, worker paragraph conversion और virtual fallback समान दिखते हैं पर newline/gap markers, entity decoding और selection offsets के contracts अलग हैं। इन्हें तत्काल एक helper में मिलाना असुरक्षित होगा। HTML bridge no-worker fallback में plain text `.trimEnd()` है; worker `plainTextToHTML()` में वही trimming नहीं। यह source-level parity difference है; final saved whitespace पर वास्तविक असर caller/normalization review के बाद तय करें।

Plan: shared conversion fixtures (blank/trailing lines, CRLF, NBSP, Hindi nukta, emoji, gap markers) से worker/main/fallback outputs compare; fidelity contract के बाद consolidation।

### B04-R1-01 — कोई removal मंजूर नहीं

Browser-persisted history flag false है लेकिन memory history, legacy cleanup और compatibility branches हैं। History store localStorage code को केवल current flag देखकर safe-to-delete नहीं कहा गया। Worker fallback, composition guards, virama markers और virtual history suppression सक्रिय safety mechanisms हैं। Keep।

## सुरक्षित व्यवहार और ownership

- Worker results input sequence, document load sequence और buffer version से stale responses रोकते हैं। History restore input bridge generation और pending patch batches invalidate करता है।
- Buffer memory commit dirty state रखता है; file save की तरह saved animation नहीं दिखाता। Dirty virtual document materialize fail हो तो flush error rethrow करता है।
- Worker lanes में timeout/error/cancel cleanup और restart हैं; virtual document release operation मौजूद है।
- Hindi handlers composition के दौरान logical mutation guards रखते हैं; custom logical edits history hooks से जुड़े हैं। NFC और logical dependent-mark repair अलग काम हैं, इन्हें duplicate मानकर merge/delete न करें।
- Undo history वर्तमान में per-realm memory store है; reload पर durable undo का वादा नहीं। Recovery working copy और undo history अलग systems हैं।

## File/system map

नीचे केवल reviewed responsibility groups हैं; final verified system counts नहीं।

| फ़ाइल | समीक्षा समूह | स्थिति |
|---|---|---|
| 00-hindi-unicode-input.js | Unicode units; logical edit plans; normalization/caret; input/composition lifecycle — 4 | targeted; overlay geometry/सभी DOM helpers बाकी |
| 01a-editor-foundation-history.js | clean content conversion; history identity/store; snapshot/grouping; flush/reset — 4 | partial; focus/UI बाकी |
| 01b-history-auto-scroll.js | snapshot restore; undo/redo/shortcut — 3 | partial; autoscroll geometry बाकी |
| 01d-editor-init-chapters.js | input/history/Hindi listener integration — 1 scoped group | partial |
| 01g-trash-drafts-virtualization.js | worker lane request/error/timeout lifecycle — 1 scoped group | partial; trash/draft UI बाकी |
| 01h-virtual-editor-pipeline.js | virtual lifecycle; bridge/fallback; buffer commit/flush; generation guards — 4 | partial; complete selection/render branches बाकी |
| editor-html-bridge-worker.js | conversion; virtual document messages; error responses — 3 | targeted; full patch/stat semantics बाकी |
| editor-processing-worker.js | processing dependency | snapshot only; semantic review लंबित |

## Verification और अगला काम

`node --test tests/hindi-dependent-input.test.js tests/editor-working-copy.test.js tests/editor-startup-skeleton.test.js tests/local-file-word-count.test.js tests/paragraph-model.test.js`: **38/38 Node test entries pass**, failures/skips 0। Hindi worker fixture round-trip `हिन्दी\nsecond` सुरक्षित निकला। ऊपर के तीन failure probes fake DOM/helpers/worker realm में चले; real user files नहीं छुईं।

इन tests से browser-native undo, actual IME, cross-window selection और all virtual branches verified नहीं हैं। Historical regression baseline comparison से सिद्ध नहीं। कोई fix/removal लागू नहीं। अगला planned batch naming/details; outstanding editor browser checks और same-realm save race ledger में खुले रहेंगे।
