# बैच 10 — Folder mutation और async ownership के isolated प्रमाण

तिथि: 2026-12-10। Product code/config/real data नहीं बदले। [चार source hashes और छह scenarios](BATCH_10_EVIDENCE.json)। Reproduce: `node scripts/refinement-batch10.mjs`। Synthetic directory objects, VM globals और controlled promises हैं; कोई वास्तविक removeEntry, disk write, DB या server access नहीं।

## B10-R3-01 — sibling-tab folder deletion guard gap पुष्ट

B03-R3-01 के लिए actual `manageLocalLibraryProject` को fake unlinked folder/parent पर चलाया। Confirm dialog fixture ने हाँ कहा; यह user की real deletion approval नहीं है। Host snapshot में target folder का sibling editor record दिया। Function के dependencies (refresh/notifications) fake हैं।

| Target editor | Fake recursive removal calls | Host snapshot reads |
|---|---:|---:|
| Current page projectDirectoryHandle | 0 | 0 |
| Sibling host record, current page handle=null | 1 | 0 |

Same-page control ने “Close this project…” guard दिया। Sibling case में fake parent.removeEntry(`Target`, {recursive:true}) तक execution पहुँचा। इससे helper में host-wide guard absence व्यवहार सहित पुष्ट हुआ। Real iframe library UI reachability, दूसरे browser windows और move/copy path इस probe में नहीं चले। Folder mutation के सभी entry points में एक centralized ownership contract चाहिए। No fix applied।

## B10-R3-02 — delayed raw-import write में mixed project ownership पुष्ट

B06-R3-01 को actual `createTextImportDraft` और `writeDraftToLocalFile` जोड़ी से जाँचा। File handle पहले Project A के लिए resolve हुआ, fake body write promise पर रुका। उस दौरान same-realm globals Project B और उसके draft array में बदले; फिर write पूरा किया। Metadata writer fake है और invocation पर current folder/IDs record करता है।

| Scenario | Body destination | Metadata writer context | Result |
|---|---|---|---|
| No switch control | A/import.txt | A, import-A | returned index 0; saved |
| Switch while body write pending | A/import.txt | B, existing-B | returned index 0; saved |

महत्वपूर्ण सीमा: fixture में imported A text **B body पर overwrite नहीं हुआ**। Native file handle A का ही रहा। पुष्ट समस्या: metadata continuation नया project context लेता है और success/returned index पुराने import का होते हैं। Actual B metadata bytes इस test में नहीं लिखीं। Caller `runRawTextImport` लौटे index से switchDraft करता है; UI timing के साथ इस आगे की गलत navigation को reproduce करना बाकी है।

Full UI में project/tab switch रोकने वाला dialog/host barrier इस fixture में simulate नहीं है। Separate retained iframes अपने globals रखते हैं; केवल sibling activation से ये same-realm globals बदलते हैं, ऐसा दावा नहीं। Real reachability audit के बाद risk severity final करें। Plan: captured project + metadata payload/result identity, post-await checks और existing open/switch barrier contracts। No code change।

## B10-R3-03 — save dispatcher stage/write target drift पुष्ट

B02/B04 same-realm save ownership प्रश्न के लिए actual `saveCurrentProject` execute हुआ। Draft A active; fake working-copy stage ने A और उसका text capture किया और pending रहा। While pending curDraft B किया, फिर stage resolve हुआ। File writer की जगह invocation recorder था; यह dispatcher decision का proof है, disk corruption नहीं।

| Scenario | Working-copy stage | Subsequent current-draft writer |
|---|---|---|
| No switch | A / unsaved A | A / unsaved A |
| Switch during stage | A / unsaved A | B / B |

इससे save request में initial document ownership capture और continuation target अलग होने की पुष्टि हुई। A edits working-copy में stage हुईं; recovery, hidden-switched snapshot save और switchDraft के deferred save paths भी मौजूद हैं। इसलिए “A edits खो गईं” या “B पर A text लिखा” निष्कर्ष नहीं निकाला जा सकता।

Source follow-up: local switchDraft target load के बाद curDraft बदलता है और previous snapshot को अलग save callback देता है; इस path की autosave/manual save interleaving की full browser simulation नहीं हुई। Fixture ने actual switchDraft/worker flush/autosave status logic नहीं चलाया। अगली verification में overlapping saves की completion, saved/dirty indicator और document-specific flush barriers जाँचें।

## Verification

- Audit script: **6/6 controlled scenarios assertions pass**; इनमें तीन switched/sibling cases और तीन no-switch/same-page controls हैं।
- `node --test tests/project-library-actions.test.js tests/project-tabs.test.js tests/editor-working-copy.test.js tests/project-startup-restore.test.js`: **38/38 Node test entries pass**, failure/skip 0।
- इन existing tests का pass नए race scenarios resolve होना नहीं बताता; isolated evidence current gaps दिखाता है। Historical regression baseline comparison नहीं हुआ।

## Action boundaries

No product fix/removal applied। उच्च प्राथमिकता: destructive folder actions के लिए host-wide open/closing/booting ownership guard। Async import/save के लिए immutable operation identity और safe continuation contract जाँचकर ही fix योजना बने। Blanket “सभी tabs बंद” या save systems merge करना अभी solution नहीं माना गया।

Coverage: ये selected extracted functions पर deeper evidence हैं; पूरे library/import/storage modules source-reviewed नहीं हुए। Next planned review core editor remainder/real event-order fixtures है; पिछले facts/metadata findings और corrected blocked-access result खुले ledger के अनुसार रहें।
