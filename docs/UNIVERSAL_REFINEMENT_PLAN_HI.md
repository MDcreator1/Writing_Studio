# यूनिवर्सल रिफाइनिंग कार्ययोजना

## उद्देश्य और वर्तमान स्थिति

इस योजना में पूरे वेब ऐप की तीन स्तरों पर समीक्षा होगी। अभी तैयारी और संरचनात्मक inventory बनाई गई है; सभी फ़ाइलों की गहरी semantic समीक्षा या feature verification पूरा होने का दावा नहीं है। वर्तमान working tree में पहले से बदली और नई फ़ाइलें हैं; इन्हीं सहित baseline बनेगा, किसी बदलाव को reset नहीं करना है। Backend/frontend विभाजन बाद का अलग कार्य है।

## दायरा और आधार

- सभी first-party HTML, JavaScript, workers, CSS, SQL migrations, server services, developer scripts और tests समीक्षा में आएँगे। `server/package.json`, lockfile, compose और README/architecture/working docs की configuration समीक्षा भी होगी।
- Dependencies, binaries, generated fixtures और user workspace data को product code नहीं मानेंगे। `.env` के secret values, tokens, passwords और private keys रिपोर्ट में नहीं आएँगे; आवश्यक configuration key names और व्यवहार ही दर्ज होंगे।
- [फ़ाइल रजिस्टर](refinement/FILE_REGISTER_HI.md) में प्रत्येक code file की प्राथमिक सूची है। [inventory.json](refinement/inventory.json) में hashes, named functions और सीमित static references हैं। ये समीक्षा संकेत हैं, deletion निर्णय नहीं।
- दोबारा inventory: repository root से `node scripts/refinement-inventory.mjs`। उत्पन्न रिपोर्टों की diff देखकर नई/बदली फ़ाइलें समीक्षा में जोड़ें।
- सिस्टम = एक स्पष्ट व्यवहार/जिम्मेदारी और उसका state, inputs, outputs व lifecycle; functions या event listeners की संख्या को सिस्टमों की संख्या नहीं मानना है। एक cross-file सिस्टम का एक stable ID और अनेक participating files हो सकते हैं।

## चरण 0: मौजूदा व्यवहार सुरक्षित करना

1. Git commit, dirty/untracked paths और source hashes दर्ज करें। उपयोगकर्ता के चल रहे बदलावों को अलग पहचानें।
2. हर HTML की script/style load order, inline handlers, globals, workers, navigation और dynamic references जोड़कर dependency map सत्यापित करें।
3. डेटा ownership map बनाएँ: local JSON/TXT, IndexedDB handles/working store, localStorage settings, remote PostgreSQL, derived caches और recovery buffers।
4. Settings compatibility matrix बनाएँ: key/default, reader/writer, schema normalization, पुराने values, per-user/project/device scope और reset behavior।
5. बदलाव से पहले relevant automated tests और browser workflows के baseline परिणाम दर्ज करें। Failure पहले से है या बदलाव से आया है, स्पष्ट रखें। User के वास्तविक documents पर destructive परीक्षण नहीं; fixtures/अलग workspace लें।

## स्तर 1: वास्तव में अनुपयोगी कोड

हर candidate के लिए definition और सभी callers, HTML/inline/global references, worker messages, CSS class creation, feature flags, fallback paths, compatibility readers, tests और persisted settings जाँचें। प्रयोगात्मक/कम इस्तेमाल वाला feature अपने आप obsolete नहीं है।

सुरक्षित removal तभी जब कोई वर्तमान feature, setting, पुराने data का reader, recovery, offline/permission failure या supported device path प्रभावित न हो। केवल text search में zero references पर्याप्त नहीं। Migration history, schema compatibility और storage key को dead code की तरह न हटाएँ।

प्रत्येक candidate रिकॉर्ड: `R1-ID`, file:line, उद्देश्य, निष्क्रियता के प्रमाण, संभावित indirect callers, settings/data impact, confidence, proposed deletion, regression checks और rollback। निर्णय `keep / investigate / safe-to-remove` होगा। पहले जाँच, फिर छोटे अलग बदलाव में deletion और सत्यापन।

## स्तर 2: समान और आंशिक रूप से दोहराए सिस्टम

सिर्फ नाम या समान snippets नहीं: inputs, outputs, side effects, persistence order, errors, cancellation, concurrency और local/remote semantics की तुलना करें। समान लक्ष्य लेकिन अलग storage guarantees वाले implementations को बिना adapter contract के न मिलाएँ।

प्राथमिक समीक्षा समूह:

| समूह | तुलना के प्रमुख क्षेत्र | प्रस्तावित निर्णय का आधार |
|---|---|---|
| Saving और recovery | storage foundation, autosave, working copy/store, database editor, local-file editor | durable commit और recovery guarantees |
| Project identity/navigation | project-data, session, tabs, tab-host, library, remote workspace | stable identity, account और device scope |
| Import/promote/transfer | text import, advanced split/promote, library transfers, folder sync | destination durable होने के बाद source cleanup |
| Opening/loading UI | startup skeleton, document opening, naming opening, panel loaders | error/cancel/ready lifecycle और stale requests |
| Naming | normalizers, matcher, scan policy/memory/source, details views | authoritative source, alias और Unicode rules |
| Editor actions | history, virtual pipeline, Hindi input, clipboard, local Markdown | selection, composition, undo और text fidelity |
| UI/settings | shared CSS, page CSS, theme overrides, mobile panels | cascade, breakpoints और persisted preferences |
| Server boundaries | HTTP validation, storage, staging, links, sessions, administration | auth, ownership, transactions और conflict semantics |

हर `R2-ID` में participating files, behavior comparison, intentional differences, proposed owner/API, adapters, rollout order, compatibility checks और rollback लिखें। Shared helper तभी निकले जब contract स्पष्ट हो; filenames या script order का व्यापक बदलाव अभी नहीं।

## स्तर 3: regression और पूरा सिस्टम दस्तावेज़

हर सिस्टम के happy path के साथ reload, cancel, failure, permission loss, stale state और concurrency जाँचें। पुराना व्यवहार टूटने का प्रमाण test, repeatable browser steps या baseline comparison से दें। बिना baseline के किसी समस्या को निश्चित regression न लिखें।

| कार्यक्षेत्र | आवश्यक सत्यापन |
|---|---|
| Home/library | folder selection, project create/open, recent/group/action, account switch, reload |
| Story/Novel | chapter/part/draft/trash, undo/redo, Hindi composition, find/replace, focus mode |
| Persistence | autosave/manual save, working-copy restore, crash/reload, write failure और data fidelity |
| Import/export | split, batch promote, smart clipboard, large documents, duplicate titles, cancellation |
| Naming/details | alias/category, scoped/deep scan, facts/notes, source promotion और derived cache |
| Local files | TXT/Markdown open/edit/save, tabs, removal, linked file और reload |
| Database/linked | auth/roles, profile resume, review gate, sync, conflicts, disconnect और sessions |
| Server | schema version, authorization/ownership, request limits, staging transaction, retries |
| UI | themes, zoom, desktop/tablet/mobile, keyboard/focus, panels, status और accessibility |
| अन्य pages | News editor, AI prototype और home overview के वास्तविक supported paths |

सम्बंधित root tests: `node --test tests/*.test.js`; backend: `npm --prefix server test`। पहले batch की relevant tests चलें; पूरा suite integration checkpoint पर। Browser harness को पढ़कर isolated fixtures के साथ चलाएँ। Real PostgreSQL verification अलग configured test database पर हो; production या user DB पर स्वतः migration/reset नहीं। Static checks, source-contract tests, browser और PostgreSQL परिणाम अलग दर्ज हों। किसी test pass को पूरे feature का प्रमाण न मानें।

## अंतिम PROJECT.md का स्वरूप

स्तर 3 की समीक्षा के साथ repository root में `PROJECT.md` बनेगा। अभी अधूरी inventory को verified documentation का नाम नहीं देना है। प्रत्येक फ़ाइल की entry में:

- Path, भूमिका, review date/source hash और reviewer status।
- सिस्टम IDs, स्पष्ट जिम्मेदारियाँ और सत्यापित सिस्टम संख्या।
- Public/global API, incoming/outgoing dependencies और load-order requirements।
- State/settings/data readers-writers, side effects, events और worker/API contracts।
- Local/cloud/device differences, error/recovery paths और concurrency constraints।
- Tests/manual evidence, ज्ञात issues, R1/R2/R3 findings और अगली कार्रवाई।

`PROJECT.md` में ऊपर architecture summary, page-to-system map, storage ownership, settings index और startup commands होंगे; बड़ी file entries linked volume files में रखी जा सकती हैं। हर code file की entry अनिवार्य है। CSS में component/cascade/responsive responsibilities, HTML में boot/navigation/DOM contracts, SQL में tables/constraints/version, tests में validated behavior दर्ज हों। Pure test/helper file के लिए product-system count `लागू नहीं` लिखें।

## कम-टोकन निष्पादन क्रम

1. Inventory और existing tests/docs reuse करें; secrets और विशाल files chat में dump न करें।
2. Dependency boundary के अनुसार छोटे batches: boot/config → storage/settings → library/tabs/session → core editor → naming/details → import/promote → cloud/linked/server → remaining pages/CSS। Cross-boundary dependencies साथ पढ़ें।
3. पहले symbol/reference searches और सीमित line ranges; पूरी file केवल आवश्यक होने पर। Exact duplication script से निकालें, semantic duplication targeted review से।
4. हर batch में तीनों स्तर की findings और file entries साथ लिखें। बिना code change के relevant checks baseline के लिए एक बार पर्याप्त हैं।
5. Work ledger में last-reviewed hash, findings और next batch रखें; अगली बैठक में पूरा repository दोबारा न पढ़ें। Hash बदला हो तो संबंधित review stale घोषित करें।
6. हर batch के बाद संक्षिप्त रिपोर्ट: files reviewed, confirmed findings, unresolved questions और checks। लंबी चर्चा केवल वास्तविक निर्णय पर।

## ज्ञात शुरुआती संकेत और सावधानियाँ

- `ARCHITECTURE.md` में backend न होने वाला वर्णन current `server/src`, migrations और remote adapter संरचना से मेल नहीं खाता। Documentation refresh जरूरी है।
- Working guide का static-server flow local-only और cloud login के HTTPS backend flow में स्पष्ट अंतर चाहिए। हाल की database timeout, non-JSON sign-in और origin-denied स्थितियाँ startup/auth regression checklist में शामिल हों।
- वर्तमान source classic globals और HTML load order पर निर्भर है; automated reference count पूर्ण call graph नहीं है।
- बहुत से user changes पहले से मौजूद हैं। Refinement commits में उन्हें अनजाने में शामिल या overwrite न करें।

## समापन की शर्तें

सभी first-party files reviewed; हर finding का evidence/decision; settings और data compatibility सुरक्षित; approved refinements के checks सफल; unresolved defects स्पष्ट; PROJECT.md की system counts और dependency links सत्यापित; docs वर्तमान startup flows से मेल खाएँ। Backend/frontend विभाजन के लिए केवल future boundary notes जमा होंगे, actual restructuring अलग योजना और baseline के बाद होगी।
