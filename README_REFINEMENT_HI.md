# रिफाइनिंग बदलाव और रोलबैक

प्राथमिकता और मूल findings [सुधार प्लान](docs/refinement/FIX_PRIORITY_PLAN_HI.md) तथा [कार्य-लेजर](docs/refinement/WORK_LEDGER_HI.md) में हैं। इस README में इस चरण के बदलाव और उन्हें अलग-अलग वापस लेने का तरीका दर्ज है। Checkout में पहले से बदलाव हैं। Rollback करते समय नीचे बताई functions और URL versions तक edit सीमित रखें।

## 2026-12-11 — Editor history, virtual selection और numeric settings

| Finding | बदलाव | वापस कैसे लें |
| --- | --- | --- |
| B04 / B11-R3-03 | [01b-history-auto-scroll.js](assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js) में undo/redo snapshot सफल होने के बाद history index बदलता है। Deferred caret restore उसी history restore और document load तक सीमित है। Materialized virtual editor में वही state भी चाहिए। | `restoreEditorHistorySnapshot` से नया load-sequence guard हटाएँ और materialized branch में पिछला virtual/plain selection fallback लौटाएँ। `undoEditorHistory` और `redoEditorHistory` में index को restore से पहले घटाने/बढ़ाने वाला क्रम लौटाएँ। |
| B11-R3-02 | [01g-trash-drafts-virtualization.js](assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js) में `expandVirtualEditorForSelection` पुराने async result को नए document में selection लगाने से रोकता है। [01h-virtual-editor-pipeline.js](assets/pages/story-novel-project-editor/js/01h-virtual-editor-pipeline.js) में `temporarilyMaterializeVirtualEditor` async bridge से पहले और बाद में identity जाँचता है और उसी state का pending pointer साफ करता है। | `expandVirtualEditorForSelection` में नया load/state guard हटाएँ। `temporarilyMaterializeVirtualEditor` में bridge के बाद सीधा materialization, फिर पहले का key check और key-guarded pointer cleanup लौटाएँ। |
| B02-R3-03 | [05a-editor-advanced-config.js](assets/shared/js/05a-editor-advanced-config.js) में `lmEditorAdvancedNumber` invalid, null और blank values पर default लेता है। Explicit zero और numeric strings सुरक्षित हैं। | उसी function में stored value की calculation वापस `Number(lmEditorAdvancedStored()[key])` करें। |
| B11 Hindi IME | [00-hindi-unicode-input.js](assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js) में deferred composition repair और normalization मूल document load तथा composition से बाँधे। [01d-editor-init-chapters.js](assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js) में वही guard अगली formatting/autoscroll frame पर लगाया। | Hindi input initializer से `compositionSequence`, `compositionDocument` और `isCurrent` guard हटाकर पुराना composition callback लौटाएँ। Editor initializer से `documentGeneration` option और दूसरे frame का guard हटाएँ। |
| Browser cache | [Editor HTML](story-novel-project-editor.html) में छह बदली scripts के cache versions अपडेट किए। | Rollback हुए scripts के पुराने query values बहाल करें। `05a`: `20261211-cache-reload`, `01b`: `20260903-js-module-split`, `01g`: `20261205-file-project`, `01h`: `20261205-naming-loading`, `00-hindi`: `20260619-large-input-defer`, `01d`: `20261205-startup`। |
| Regression tests | [refinement-editor-state.test.js](tests/refinement-editor-state.test.js) में invalid numeric settings, failed undo/redo, delayed caret, pending selection/materialization और IME completion के fixtures हैं। | संबंधित behavior के rollback पर उसी से जुड़े checks वापस लें। पूरे batch के rollback में यह test file हटाएँ। |

IME guard जोड़ने से पहले पूरी frontend Node suite में **312/312** पास हुए। IME guard के बाद editor-state और Hindi input की focused suites में **37/37** पास हुए। वास्तविक OS Hindi IME, Chrome interaction और NFC caret offset की जाँच बाकी है।

प्रोडक्शन deployment इस चरण से बाहर रखा गया। Naming/aliases/graphs, startup/handles, import fidelity तथा responsive UI की बाकी findings प्राथमिकता प्लान में हैं।

## 2026-12-11 — Naming aliases, graph counts और refresh

| बदलाव | रोलबैक |
| --- | --- |
| `04a-state-defaults-normalization.js` में alias की पहचान NFC, case और whitespace से होती है। Loader और edit path एक ही normalizer इस्तेमाल करते हैं। `03a-naming-panel-core.js`, `03b-naming-categories-search.js` और `03f-naming-portable-transfer.js` में chip add, save और transfer उसी पहचान को अपनाते हैं। Display spelling मूल value से रहती है। | `namingAliasIdentity` हटाएँ और `normalizeNamingAliases`, `normalizeNamingData` तथा `applyNamingEntryEdit` में पिछले lowercase comparisons लौटाएँ। तीन editor files में पिछले स्थानीय alias comparisons/filter लौटाएँ। |
| `04aa-naming-matcher.js` source और search terms को NFC में मिलाता है। Project Details के लिए एक अक्षर के नाम भी गिने जाते हैं। `00fb-naming-scan-memory.js` के signature में version जोड़ने से पुरानी matching पद्धति के cached counts फिर से scan होते हैं। | Matcher में पुराना whitespace/case normalization और दो-अक्षर minimum लौटाएँ। Scan memory signature में पुरानी entries array लौटाएँ। |
| Details की `00a`, `00b`, `00c` और `00d` scripts में name counts के लिए एक matcher है। Counts document object, उसके actual text और primary/alias matcher से cache होते हैं। Names, document bars और chapter graph में aliases शामिल हैं। Facts अपने keyword counter पर हैं। Refresh documents और Naming source फिर पढ़ता है। Legacy `total-mentions.json` की पुरानी entries इस path में अब इस्तेमाल नहीं होतीं और फ़ाइल हटाई नहीं गई। पहली बार counts फिर निकाले जाते हैं। | `projectDetailsCountDocumentName` और उसका WeakMap हटाएँ। Details में name counts के पुराने `projectDetailsCountDocumentTerm(documentItem, entry.name)` paths, `00b` की disk cache load/save और `00c`/ `00d` के पुराने notes load/refresh paths एक साथ लौटाएँ। |
| Home, News, Editor और Project Details में बदली scripts के cache query values अपडेट हैं। Project Details matcher अब foundation script से पहले load करता है। | `04a` का पुराना `20261110-workspace-merge-1` लौटाएँ। Editor के `03a`, `03b`, `03f`, `00fb` और matcher के पुराने versions क्रमशः `20260906-page-category-shortcuts`, `20261129-naming-refresh`, `20261112-render-stats`, `20261129-scan-audit` और `1` हैं। Details में नया matcher tag हटाएँ और `00a`–`00d` के लिए क्रमशः `20260904-naming-data-safety`, `20260903-js-module-split`, `facts-recovery`, `20260903-js-module-split` लौटाएँ। |
| [Alias regression fixture](tests/naming-alias-refresh.test.js) alias बदलने पर total 2 से 4, overlapping alias का एक बार count, graph bars, document text edit, अलग project, NFC, Facts isolation और source reload जाँचता है। | संबंधित behavior वापस लेने पर उसी से जुड़े regression checks हटाएँ। पूरे batch को लौटाने पर नई fixture फ़ाइल हटाएँ। |

`node --test tests/naming*.test.js tests/facts-persistence.test.js` में **13/13 पास**। Chrome storage smoke में **BROWSER_PASS** और Editor तथा Project Details page scripts load हुए। यह smoke अंतिम shared-normalizer adjustment से पहले चला। Alias edit से graph तक पूरी browser interaction और preview में alias highlighting की अलग जाँच बाकी है।

### Chrome follow-up — Alias edit से graph और preview तक

Preview के appearance button में पहले primary name अकेला भेजा जाता था, इसलिए graph में गिने गए aliases पर highlight नहीं आता था।

| बदलाव | रोलबैक |
| --- | --- |
| `04aa-naming-matcher.js` में count और preview एक ही match ranges इस्तेमाल करते हैं। Preview ranges document क्रम में हैं और NFC-equivalent text को मूल Unicode offsets पर वापस map करते हैं। | `ranges` हटाएँ और `findRanges` की body वापस `count` में रखकर ranges की संख्या लौटाएँ। |
| Details की `00b-details-document-names.js` appearance preview को पूरा Naming entry देती है। `00a-details-foundation-documents.js` Naming highlights के लिए matcher और सामान्य term preview के लिए पुराना term path इस्तेमाल करती है। | Appearance preview में `mentionTerm: entry.name` लौटाएँ। Preview की `namingEntry` option, `showMentions` और HTML helper का चौथा parameter हटाकर पुराने term-only calls लौटाएँ। Editor और Details में matcher तथा Details की `00a`/`00b` script query values `20261211-alias-counts` पर वापस करें। |
| Chrome harness और `naming-alias-refresh.test.js` में alias edit, durable save, graph refresh, original Unicode spelling और preview navigation के checks जोड़े। | Browser harness से `alias-preview-fixture` वाला block और उसकी PASS entry हटाएँ। Node fixture से `preview ranges preserve raw Unicode, whitespace and document order` check हटाएँ। |

Chrome में editor के controls से `Ravi` हटाकर `क़ाम` save किया, folder में save verify किया और पहले से खुले Details में Refresh दबाया। Chapter graph में count **2 से 3** हुआ। Preview ने `Ravi Kumar`, `क़ाम` और `क़ाम` को मूल spelling में highlight किया। उसने हटाए गए alias और `क़ामदार` के भीतर substring को छोड़ दिया। Next और Previous से सही highlight चुना गया। Chrome harness में **BROWSER_PASS** और focused Node suite में **14/14 पास**।

Chrome `--stability` रन में भी alias flow, offline retry, reconnect और session takeover checks के साथ **BROWSER_PASS** मिला।

## 2026-12-11 — Startup, saved handles और settings fallback

| बदलाव | रोलबैक |
| --- | --- |
| `06w-project-tab-host.js` saved tab payload और routes को शुरू में validate करता है। खराब row या unavailable folder के बाद बाकी tabs restore होते हैं। Native folder identity पर 4 सेकंड की मौजूदा सीमा लगती है। Timeout या error होने पर opening और move/delete guard fail होते हैं। | `savedTabState` और cloud tuple validator हटाकर पुराना snapshot reader व restore-loop checks लौटाएँ। Per-tab error boundary और `sameFolder` wrapper हटाकर मूल folder comparisons लौटाएँ। |
| `06m-database-profiles.js` में invalid JSON, malformed rows और duplicate IDs से valid profiles का restore रुकता नहीं। Server URL, instance और user से बँधी token identity बनी रहती है। | `list` को पुराने JSON parse और profile projection पर लौटाएँ। |
| `06a-project-storage-foundation.js` में saved handle delete abort/timeout पर settle और connection close करता है। Folder permission query bounded है। Silent restore में permission prompt नहीं खुलता। | `deleteStoredDirectoryHandle` का पिछला transaction lifecycle और `verifyProjectPermission` की सीधी `queryPermission` वापस रखें। |
| `06c-workspace-library-settings.js` में pending Recent queue invalid rows छोड़कर valid rows sync करती है। पहले खराब payload की copy account-scoped `:pending:recovery` में रहती है। `00-home-page.js` में folder, cloud, upload और legacy import failures अलग संभलते हैं। | Recent queue में पुराना parse वापस लगाएँ और `readPendingAccountRecents` helper हटाएँ। Home `initHome` में पुराने grouped restore और सीधे upload/import awaits लौटाएँ। Recovery copy रखी जा सकती है। |
| `05a-editor-advanced-config.js` में malformed formatting के लिए valid legacy value, browser setting और default का क्रम लागू है। Explicit zero रहता है। | `lmEditorAdvancedStored` के पुराने nullish formatting expressions और `lmEditorAdvancedNumber` का पिछला scalar check लौटाएँ। `lmEditorStoredNumber` हटाएँ। |
| चार entry HTML pages में बदले modules की cache query values अपडेट हैं। Chrome fixture में alias save के दौरान अस्थायी `NotReadableError` आने पर सीमित polling retry है। | बदले URLs के पुराने versions लौटाएँ। Profiles: `20261113-cloud-login`, foundation और library: `20261211-project-retry`, tab host: `folder-tab-guard`, Home script: `20261205-file-project`, advanced settings: `20261211-refinement`। Harness में alias fixture के progress label, read retry और reconnect diagnostic को अलग से हटाया जा सकता है। |

**63/63 focused Node tests पास।** Malformed tabs/profile data, folder identity failure के बाद अगली queued open, permission denial और explicit prompt, IndexedDB abort/timeout, malformed Recent queue, Home failure isolation तथा formatting defaults/zero के fixtures शामिल हैं। संबंधित regression checks `project-tabs`, `database-profile-resume`, `project-handle-storage`, `project-startup-restore`, `account-recent-projects` और `refinement-editor-state` test files में हैं। किसी behavior के rollback पर उसी का fixture वापस लें।

Chrome `--stability` में **BROWSER_PASS**, जिसमें local editor reopen, cloud profile reconnect और offline queue शामिल हैं। Alias fixture सामान्य और stability रन में रहती है। `--database` में उसे अलग रखा ताकि उसी editor की saved folder state linked reconnect fixture में इस्तेमाल न हो।

पूरी frontend Node suite में **325/325** पास। Chrome `--database --progress` में भी **BROWSER_PASS** मिला। Stale folder पर reconnect, account-specific local restore, cloud profile reconnect और reload पर saved tabs का क्रम व active editor सत्यापित हुए।

Chrome harness में inline reconnect और account folder prompt को उनके inline route पर चलाया। Desktop tab restore अलग fixture में चला। Account prompt fixture ने guest mode से signed-in mode में स्पष्ट switch किया। Local File action की पुरानी disabled assertion को मौजूदा enabled behavior से मिलाया। Harness rollback के लिए दोनों inline host overrides, fixture का session switch, reconnect diagnostic और Local File assertion का बदलाव वापस लें।
## 2026-12-12 — Import, worker, mobile और UI fixes

| बदलाव | रोलबैक |
| --- | --- |
| `06-text-import.js` में DOCX ZIP directory, local header, payload और XML checks हैं। File और expanded document text की सीमा 32 MiB है। Decompression घोषित size पर रुकता है। Nested paragraph का text दो बार नहीं जुड़ता। | `textImportFindZipEntry`, `textImportInflateRaw` और `textImportReadDocx` के पिछले implementations लौटाएँ और `TEXT_IMPORT_DOCX_LIMIT` हटाएँ। |
| `05a-advanced-import-splitting.js` में fallback split अंतिम शब्द से जुड़ी punctuation साथ रखता है। `editor-processing-worker.js` invalid numeric entity पर replacement character देता है। | Split से `attached` calculation हटाकर `minimumBoundary` लौटाएँ। Worker में पिछली `Number.isFinite` branch लौटाएँ। |
| `00fb-naming-scan-memory.js` failed IndexedDB open के बाद पुनः प्रयास कर सकता है। `server/src/http.js` sign-in/register में JSON object shape जाँचता है। | IndexedDB promise का नया rejection handler और HTTP body shape check हटाएँ। |
| News और AI CSS में narrow grid tracks और header wrapping हैं। Home overview unknown ID पर Story का active state लगाता है। AI console audit timers clear/restart पर cancel होते हैं और audit sample results के रूप में चिह्नित है। | दोनों CSS files के grid और wrapping edits लौटाएँ। Overview में पुरानी `id` selection लौटाएँ। AI script में timer Set, cancellation और simulated audit heading का बदलाव लौटाएँ। |
| Floating panel restore document generation और dialog state जाँचता है तथा input selection रखता है। Overflow label rerender पर detached elements के animations cancel होते हैं। | `02-floating-panel-focus-return.js` के नए snapshot fields और deferred guards हटाकर पुराना caret fallback लौटाएँ। `06ad-overflow-labels.js` से detach observer हटाएँ। |
| HTML और worker URL के cache versions बदले। `tests/refinement-import.test.js` में ZIP, punctuation और worker regression checks हैं। | संबंधित script/style query versions पिछले diff से लौटाएँ और संबंधित regression check हटाएँ। |

Chrome responsive probe में 22 observations हुए। News और AI की 360 px viewport expansion समाप्त हुई। अंतिम Chrome storage stability रन में **BROWSER_PASS** मिला। संयुक्त Node रन में **358/358** checks पास हुए। उसके बाद focused import और worker रन में **3/3** पास हुए।

बाकी verification में वास्तविक OS Hindi IME और mobile keyboard, worker fallback parity, conclusion scope, sync lock compatibility, linked journal scope और production deployment शामिल हैं।
