# लेखक मंच — 17 बैचों का सुधार प्राथमिकता प्लान

पहले उन paths को सुधारें जहाँ isolated fixtures ने durable डेटा में गलत परिणाम दिखाया। उसके बाद folder/document ownership, अधूरे commits और recovery लें। UI polish और consolidation बाद में आएँगे। बैच 17 का baseline 259 frontend checks और बैच 14 का 22 embedded backend checks है। वास्तविक browser, native file provider और live PostgreSQL की सीमाएँ [PROJECT.md](../../PROJECT.md) में हैं।

## P0 — पहले दो अलग fixes

| क्रम | सुधार | पूरा मानने की कसौटी |
|---|---|---|
| **1. Facts saving और recovery** | Project Details को canonical facts service से जोड़ें। बैच 09 में edit/pin और empty-set save सफल लौटा, पर dedicated file में पुराने facts रहे। बैच 12 में corrupt dedicated file की जगह legacy facts लिखी गईं। Missing, unreadable, corrupt और valid-empty states अलग रखें। Legacy migration केवल उचित missing-file path पर हो। | अलग folder fixture में edit, pin, सभी facts हटाना, फिर reload। Existing valid-empty file खाली रहे। Corrupt या permission failure में original bytes सुरक्षित रहें। Legacy migration और सामान्य editor facts save दोनों पास हों। [बैच 05](BATCH_05_REVIEW_HI.md) · [बैच 09](BATCH_09_REVIEW_HI.md) · [बैच 12](BATCH_12_REVIEW_HI.md) |
| **2. Draft metadata overwrite रोकना** | Failed metadata read को empty drafts में बदलकर write करने वाला fallback हटाएँ। Empty metadata initialization genuine missing-file path तक सीमित करें। Cache reset की disk re-sync reports इसी fix पर निर्भर रखें। | Malformed JSON, transient read error और permission failure में metadata और TXT bytes सुरक्षित रहें। Missing-file initialization, lazy draft loading और valid read/write पास हों। बैच 09 में metadata खाली हुई थी और TXT बची थी। [बैच 02](BATCH_02_REVIEW_HI.md) · [बैच 09](BATCH_09_REVIEW_HI.md) · [बैच 13](BATCH_13_REVIEW_HI.md) |

## P1 — डेटा बदलने वाली कार्रवाइयों की ownership और recovery

| क्रम | सुधार | जाँच |
|---|---|---|
| **3. खुले folder पर move/delete guard** | Same-page check के साथ retained, opening और closing sibling tabs की native folder identity जाँचें। Folder copy verification और source cleanup का मौजूदा क्रम रखें। | Fake folder पर same-page और sibling दोनों blocked, बंद project की action सामान्य चले। अलग browser windows की सीमा दर्ज करें। बैच 10 में fake recursive deletion call पुष्ट थी। [बैच 03](BATCH_03_REVIEW_HI.md) · [बैच 10](BATCH_10_REVIEW_HI.md) |
| **4. Save/import/settings को शुरू वाले document और project से बाँधें** | Captured handle, document ID और generation से async continuation चलाएँ। Raw import body/metadata ownership, save stage/write, settings load/debounce, Naming transfer और News timer को इसी कसौटी पर जाँचें। | Delayed I/O के बीच A→B और A→B→A switch। पुराने operation का write, metadata और status सही scope में रहें। बैच 10 में body A/metadata context B और stage A/writer B पुष्ट हुए। Browser timing और वास्तविक data loss अभी अप्रमाणित हैं। [बैच 04](BATCH_04_REVIEW_HI.md) · [बैच 06](BATCH_06_REVIEW_HI.md) · [बैच 10](BATCH_10_REVIEW_HI.md) · [बैच 12](BATCH_12_REVIEW_HI.md) · [बैच 13](BATCH_13_REVIEW_HI.md) · [बैच 15](BATCH_15_REVIEW_HI.md) |
| **5. Commit, recovery और UI acknowledgement अलग करें** | Raw import, settings/manifest, promotion journal, Markdown recovery, News folder save, project creation और cache reset में durable write और बाद की sync/cleanup की अलग स्थिति रखें। News की corrupt/unreadable file को missing से अलग करें। Reset से पहले pending edits फिर जाँचें। | Failure injection पहले write, commit के बाद और cleanup पर। Retry बिना duplicate/OOB changes के काम करे। Success तभी दिखे जब संबंधित चरण पूरा हो। Recovery snapshots और original files का संरक्षण जाँचें। [बैच 02](BATCH_02_REVIEW_HI.md) · [बैच 06](BATCH_06_REVIEW_HI.md) · [बैच 08](BATCH_08_REVIEW_HI.md) · [बैच 13](BATCH_13_REVIEW_HI.md) · [बैच 15](BATCH_15_REVIEW_HI.md) |
| **6. Cloud ownership, lease और retry की रोक** | Missing managed-account state, borrowed lease loss notification, scoped linked journals, transfer के बाद link owner/recents और staged apply के बाद marker failure को अलग fixtures से जाँचें। Existing HTTP blocked-project guard और write session fence रखें। | Embedded tests में blocked/active/missing accounts और transfer, फिर staged retry पर एक revision तथा eventual cleanup। जहाँ lock order मायने रखता है वहाँ अलग PostgreSQL verification करें। Reproduced HTTP block को regression control रखें। [बैच 03](BATCH_03_REVIEW_HI.md) · [बैच 07](BATCH_07_REVIEW_HI.md) · [बैच 09](BATCH_09_REVIEW_HI.md) · [बैच 14](BATCH_14_REVIEW_HI.md) |

## P2 — सही परिणाम, startup और editor व्यवहार

| काम | प्राथमिक सुधार और प्रमाण |
|---|---|
| Naming, aliases, graph और mentions | Cache को project/source revision और name/alias signature से बाँधें। Refresh में fresh source पढ़ें। NFC equivalence, graph primary नाम बनाम alias counts, scan-memory retry और incomplete source repair guards जाँचें। [बैच 05](BATCH_05_REVIEW_HI.md) · [बैच 11](BATCH_11_REVIEW_HI.md) · [बैच 12](BATCH_12_REVIEW_HI.md) |
| Hindi IME, history, virtual selection और autoscroll | NFC caret mapping और failed-restore index पहले लें। Deferred selection, composition और focus callbacks में generation देखें। Entity decoder bounds, worker failure cleanup और fallback whitespace parity को fixtures से मिलाएँ। वास्तविक IME, shortcut, scroll cancel और reduced motion की browser जाँच करें। [बैच 04](BATCH_04_REVIEW_HI.md) · [बैच 11](BATCH_11_REVIEW_HI.md) · [बैच 15](BATCH_15_REVIEW_HI.md) |
| Startup, handles और user settings | Saved tabs/profile/pending recents validation, bounded handle operations, Home boot failure isolation और numeric null/default behavior सुधारें। Conclusion keys के scope तथा sync registry lock fallback की compatibility जाँचें। Origin parsing, invalid API payload status, schema readiness और listen failure को targeted checks दें। [बैच 01](BATCH_01_REVIEW_HI.md) · [बैच 02](BATCH_02_REVIEW_HI.md) · [बैच 03](BATCH_03_REVIEW_HI.md) · [बैच 07](BATCH_07_REVIEW_HI.md) · [बैच 13](BATCH_13_REVIEW_HI.md) · [बैच 14](BATCH_14_REVIEW_HI.md) |
| Import/parser fidelity | DOCX bounds, size budget और readable errors। Split punctuation, remainder और text conservation की fixtures। [बैच 06](BATCH_06_REVIEW_HI.md) |

## P3 — UI और verification tooling

- 360 px पर News और AI की horizontal sizing पहले reproduce करें। उसके बाद theme, overlay stacking, keyboard focus, वास्तविक mobile keyboard, zoom और motion matrix चलाएँ। AI prototype में scoped data और simulated results का स्पष्ट संकेत दें। Overview fallback और stale console/overflow callbacks के छोटे fixes अलग रखें। [बैच 08](BATCH_08_REVIEW_HI.md) · [बैच 15](BATCH_15_REVIEW_HI.md) · [बैच 16](BATCH_16_REVIEW_HI.md)
- Storage और Markdown browser fixtures को अलग output दें। Intended fixture की पहचान, configurable Chrome/port और स्पष्ट embedded/live DB selection रखें। पुराने test commands की documentation बैच 17 में अपडेट हुई। [बैच 17](BATCH_17_REVIEW_HI.md)

## बदलावों का क्रम और प्रमाण

हर fix अलग reviewable patch में लें। पहले isolated failing check, फिर fix, उस क्षेत्र के focused regressions और अंत में integration checkpoint पर relevant suites। जहाँ data migration या journal compatibility हो, पुराने fixtures के before/after bytes और reopen परिणाम दर्ज करें। Actual user folders की जगह disposable fixtures इस्तेमाल करें।

बैच 07 का blocked API bypass निष्कर्ष बैच 09 में वापस लिया गया था। Tested blocked read/write पर 404 मिला और stored data सुरक्षित रहा। Shared guard की placement भविष्य के refactor की शर्त है। Consolidation तब करें जब matching, persistence, identity और cancellation contracts tests में स्पष्ट हों। Legacy readers, journals, receipts, focus shells और CSS fallbacks को review records के अनुसार रखें। Backend/frontend विभाजन अलग चरण है।
