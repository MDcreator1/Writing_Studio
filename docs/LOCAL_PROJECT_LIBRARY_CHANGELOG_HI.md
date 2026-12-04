# Local Project Library — बदलाव और regression समीक्षा

अद्यतन: 29 नवंबर 2026। दायरा: इस चैट में local workspace, Recent Projects और external project library के लिए किए गए बदलाव।

## अंतिम व्यवहार

| क्रिया | अब क्या होता है |
|---|---|
| Local workspace चुनना | workspace root में `Local_Project_Library.json` initialize/migrate होती है; external entries की शुरुआती उपलब्धता background में जाँची जाती है। |
| Home पर workspace restore | guest/local मोड में external snapshot पहले से तैयार होती है। |
| Story/Novel या News editor restore | external snapshot background में तैयार होती है। |
| My Library बार-बार खोलना | local external entries के लिए उसी workspace का session snapshot इस्तेमाल होता है; external फ़ोल्डरों की permission/existence scan फिर नहीं चलती। workspace के अंदर के प्रोजेक्टों की सूची और connected-cloud verification अपने मौजूदा स्रोतों से आती हैं। |
| Recent खोलना | उपलब्धता हर refresh पर फिर जाँची जाती है; आखिरी सात उपलब्ध, न छिपाए गए प्रोजेक्ट दिखते हैं। |
| नया external प्रोजेक्ट सफलतापूर्वक खोलना | JSON registry और device handle cache में entry सेव होती है तथा चालू session snapshot में जुड़ती है। |
| Startup scan के दौरान नया प्रोजेक्ट खुलना | नया record scan के पुराने परिणाम से overwrite नहीं होता। |
| Startup के बाद external फ़ोल्डर हटना/बदलना | snapshot में shortcut बना रहता है; क्लिक पर वास्तविक permission और manifest की जाँच होती है। |
| Missing फ़ोल्डर पर क्लिक | `Project folder not exist / Path not exist` संदेश और Remove from library, Choose replacement folder, Cancel विकल्प मिलते हैं। permission/timeout failure को missing path से अलग संदेश मिलता है। |
| Remove from library | केवल registry/shortcut हटता है। कहानी की फाइलें या cloud project delete नहीं होते। |
| Choose replacement folder | इसी स्पष्ट विकल्प पर Windows folder picker खुलता है; वैध project folder मिलने पर मूल library ID/scope सुरक्षित रखकर नया handle और metadata सेव होता है। |
| Recent से हटाना | local JSON registry में `recentHidden` सेट होता है; My Library का external record सुरक्षित रहता है। दोबारा खोलने पर Recent में लौटता है। |
| सामान्य external/Recent shortcut | सेव handle से खुलता है; स्वतः folder picker नहीं खुलता। |
| सूची तैयार होना | spinner/Loading projects… दिखता है; सभी स्रोतों के तैयार होने के बाद पूरी सूची एक साथ लगती है। |

Snapshot की अवधि एक page session और चुना हुआ workspace है। reload/नया workspace एक नई शुरुआती जाँच करता है। नए open/remove/replace पर memory snapshot सीधे अपडेट होती है। दूसरे टैब/बाहरी कार्यक्रम द्वारा registry बदलने पर नया session उसे फिर पढ़ेगा; filesystem watcher नहीं जोड़ा गया है।

## इस चैट के बदलावों का पूरा सार

1. **अटकी browser storage:** IndexedDB open के blocked/timeout handling, late connection cleanup और version-change cleanup जोड़े। handle read/write transaction abort/error को संभाला; अनिश्चित इंतजार के लिए समय सीमाएँ जोड़ीं।
2. **जाँच के संदेश:** opening के महत्वपूर्ण चरणों के लिए `Project opening is waiting: …` diagnostic संदेश जोड़े, जिससे history, permission, manifest और loading का अटकाव अलग हो सके।
3. **पुराने handles:** read-only handle checks को bounded किया। `isSameEntry` की असफलता नया प्रोजेक्ट खोलना अनिश्चित समय तक न रोके। identity comparison समानांतर हुई।
4. **History lock:** lock पाने की कतार में समय सीमा; mutation lock के बाहर नहीं चलती। फ़ोल्डर की धीमी उपलब्धता जाँच अब write lock पकड़कर नहीं होती।
5. **Local JSON registry:** `Local_Project_Library.json` guest workspace के Recent/external metadata का authoritative स्रोत है। पहली बार legacy browser history से migration होती है। malformed JSON को browser cache से चुपचाप overwrite नहीं किया जाता।
6. **Device handles:** external handles IndexedDB में `local-library-handle:<id>` के अंतर्गत भी रखे जाते हैं। JSON में browser handle या काल्पनिक पूर्ण disk path नहीं लिखा जाता।
7. **Portable metadata:** ID, title, folderName, typeFolderName, source, relativePath, type, author, lastOpenedAt, status और recentHidden सेव होते हैं। internal workspace paths वर्तमान root से resolve होते हैं।
8. **External registry retention:** local JSON की पूरी external registry सात records पर नहीं कटती। केवल Recent का प्रदर्शन सात entries तक सीमित है।
9. **Stable identity:** external scope/ID reopening तथा replacement में सुरक्षित रहती है। पहचान बदलकर duplicate shortcut बनाने की संभावना घटाई गई।
10. **Listing performance:** metadata पढ़ते समय सभी फ़ोल्डरों की health scan हटाई; छोटी अवधि का in-flight availability reuse और parallel workspace manifest scans जोड़े। guest listing में अनावश्यक cloud-link scans हटाईं।
11. **Loading UX:** Home Recent, editor Recent और My Library में loading indicator, पूर्ण सूची का एक साथ rendering, error cleanup और पुराने concurrent render से सुरक्षा जोड़ी।
12. **External session snapshot:** बार-बार My Library खोलने पर local external entries फिर नहीं scan होतीं; Recent का refresh अलग रहता है।
13. **Missing-path recovery:** क्लिक पर वास्तविक path failure की पहचान और shortcut हटाने/दूसरा project folder चुनने के स्पष्ट विकल्प जोड़े। replacement से पहले project file validation होती है।
14. **Page updates:** Home, Story/Novel editor, News editor और Project Details में संबंधित script/style versions बदले ताकि पुराने cached scripts न चलें। Home/workspace/editor restore में startup warm-up hooks जोड़े।
15. **परीक्षण:** browser storage, JSON authority, registry retention, stable identities, snapshot caching, startup race, deletion-on-click, replacement और Recent-vs-library removal के परीक्षण जोड़े/अपडेट किए।

## बीच में आजमाए गए और बाद में हटाए गए व्यवहार

- कुछ fixes में Recent/external क्लिक पर fresh folder picker अनिवार्य किया गया था। यूजर के निर्देश पर यह हटाया गया। अंतिम व्यवहार में सामान्य shortcut क्लिक folder picker नहीं खोलता; explicit Open Local Project या Choose replacement folder ही खोलते हैं।
- पहले local rows जल्दी दिखाकर external rows बाद में जोड़ी जाती थीं। इसे यूजर के निर्देश पर loading के बाद पूरी सूची एक साथ दिखाने से बदला गया।
- JSON बनाते समय health checks की पुनरावृत्ति और shared history lock की देरी आई थी। metadata read से health scan हटाई गई और scan को write lock से अलग किया गया।
- Recent की सात-record सीमा external registry पर भी लग रही थी। local registry का पूरा record अब रखा जाता है।
- Recent से हटाने और My Library से हटाने को अलग किया गया ताकि केवल Recent साफ करने पर external shortcut न खो जाए।

## पुराने और नए व्यवहार पर असर

| क्षेत्र | समीक्षा/परिणाम |
|---|---|
| Draft save, merge, rollback, duplicate actions | मौजूदा frontend tests पास; नया library code chapter/draft text संपादित नहीं करता। |
| Editor working copy, paragraph identities/order | मौजूदा tests पास। |
| Workspace permission, cancel, drop-folder, switching | मौजूदा tests पास; पहले pending database writes flush होने की सुरक्षा बनी है। |
| Naming, facts, preferences, local adapter | संबंधित data/settings/adapter tests पास; project content schema नहीं बदला गया। |
| Cloud/offline choice, review, session fencing | frontend unit/integration tests पास। connected cloud library की server verification को स्थानीय snapshot से bypass नहीं किया गया। |
| History retention | browser-only legacy मोड की सात-record cap बनी है; local JSON registry में unlimited records, Recent में सात visible entries। |
| Temporary missing/unreadable folder | JSON record सुरक्षित; initial unavailable external entries छिप सकती हैं। session में बाद में missing होने पर shortcut क्लिक recovery options देता है। |
| Browser cache साफ होना / दूसरा browser या port | JSON metadata बचता है; external OS access capability JSON से पुनर्जीवित नहीं हो सकती। Open Local Project/explicit replacement से access फिर देना होगा। |
| Browser restart के बाद cached access failure | browser native permission API का व्यवहार अभी भी वातावरण पर निर्भर है; bounded checks और explicit recovery हैं। |

## सत्यापन: 29 नवंबर 2026

### सफल

`node --test tests/*.test.js` — **83 tests passed, 0 failed**। कुछ पुराने test files एक Node test के अंदर कई scenarios भी चलाते हैं; गिनती Node runner की है।

पाँच बदली JavaScript files पर `node --check` और संबंधित files पर `git diff --check` सफल रहे।

विशेष नए regression scenarios:

- एक workspace session में external scan केवल एक बार;
- snapshot बनने के बाद disk से फ़ोल्डर हटने पर क्लिक से missing-path पहचान;
- Recent की हर refresh पर नई उपलब्धता जाँच;
- startup scan के दौरान खुले नए प्रोजेक्ट का record सुरक्षित;
- registry removal कहानी डेटा को delete नहीं करता;
- replacement नया handle लेते हुए original ID/scope रखता है;
- JSON source authoritative, invalid JSON सुरक्षित;
- सात से अधिक external entries registry में सुरक्षित;
- Recent hide और library removal अलग।

### सीमाएँ / अपूर्ण सत्यापन

- `node --test --test-force-exit --test-timeout=15000 server/tests/*.test.js` में **17 tests failed**। अधिकांश failures में loopback HTTP connect पर `EACCES` / `Could not reach the storage server` मिला। backup test में expected rows नहीं मिलीं; पहले HTTP setup विफल होने के कारण यह cascading failure हो सकता है। इसलिए live server/database working को इस run से प्रमाणित नहीं कहा जा सकता। इस चैट के library fixes के लिए server implementation नहीं बदला गया।
- लाइव browser verification में inventory में ऐप टैब दिखा, लेकिन उसे खोलकर निरीक्षण करने पर `Tab not found / Existing tabs: none` मिला। इस अंतिम संस्करण के native picker और recovery dialog का वास्तविक browser end-to-end सत्यापन बाकी है। deletion/replacement के tests simulated handles से किए गए हैं; असली कहानी folder delete/move करके जाँच नहीं की गई।
- चैट की शुरुआत में repository में पहले से अनेक uncommitted बदलाव थे; उसी समय का अलग clean checkpoint नहीं बनाया गया था। इसलिए Git HEAD को “इस चैट से ठीक पहले का संस्करण” मानना गलत होगा। ऊपर की तुलना बातचीत में देखे व्यवहार, scoped code review और मौजूदा regression tests पर आधारित है; पूरे application पर शून्य प्रभाव की गारंटी नहीं है।
- Performance में repeated probes हटने की test verification है; वास्तविक user filesystem का before/after timing benchmark नहीं लिया गया।

## संबंधित implementation files

- `assets/shared/js/06c-workspace-library-settings.js` — registry, lists, snapshot, missing-folder actions और history।
- `assets/shared/js/06a-project-storage-foundation.js` — IndexedDB robustness और successful editor-open warm-up।
- `assets/shared/js/06b-workspace-restore-autosave.js` — workspace initialization/restore warm-up।
- `assets/pages/home/js/00-home-page.js` — Home restore के बाद warm-up।
- `assets/pages/news-article-editor/js/00-news-editor.js` — News workspace restore warm-up।
- `assets/shared/css/cloud-login.css` — साझा loading spinner।
- `home.html`, `story-novel-project-editor.html`, `news-article-editor.html`, `project-details.html` — asset version updates।
- `tests/project-library.test.js`, `tests/project-handle-storage.test.js` — library और browser storage regression coverage।

पूर्व-मौजूद server, sync, review या styling बदलावों को इस रिकॉर्ड में अपने-आप इस चैट का बदलाव नहीं माना गया है। Rollback करते समय पूरी modified file reset करने से वे असंबंधित बदलाव खो सकते हैं; केवल इस रिकॉर्ड से संबंधित scoped changes ही revert करें।
# UI follow-up: skeleton shimmer (29 November 2026)

The shared list loader now renders four project-card placeholders with an animated diagonal reflection instead of a spinner. My Library and both Home/editor Recent lists use this renderer. Colors inherit the active theme; reduced-motion preference disables the animation. Screen readers receive a Loading projects status while decorative placeholders are hidden. The project loading, validation, registry and opening logic were not changed by this visual update. JavaScript syntax and scoped whitespace checks passed; visual browser verification was not performed for this follow-up.

# Local-only session follow-up (29 November 2026)

- Selecting a guest/local workspace records the local choice in tab sessionStorage. Reloading Home in that mode does not restore a remembered cloud account automatically.
- A local project open/reload skips linked-review setup before reading any `.lekhak-sync` file. It does not ask for Open offline, resume a saved cloud profile, acquire a new cloud session, or start cloud synchronization.
- The linked-editor status watcher also skips local sessions, so it does not repeatedly read link files, display a pending cloud icon, or attempt uploads in the background.
- Existing link files and cloud data are preserved. No unlink/delete operation is performed. Normal local chapter/draft saving continues.
- An explicit cloud login, cloud project route, or confirmed sync restores the cloud workflow. Connected cloud/offline fallback review and conflict protections remain enabled in cloud mode. Choosing Continue without folder sync remains a local choice.
- Validation: `node --test tests/*.test.js` passes 87 tests. New coverage checks persisted local choice across reload, zero link/account reads and no offline prompt during local opening, zero background cloud probes, and Home account restoration only in cloud mode. Syntax and scoped whitespace checks pass. This follow-up was not verified end-to-end in a live browser.

# Current behavior (4 December 2026)

This section supersedes the account-restoration behavior in the local-only follow-up above.

- Local storage and cloud sign-in are independent. Opening a local folder, cancelling its upload prompt, and uploading it retain the signed-in account.
- Local editor routes carry the selected folder ID and optional account profile. A missing selected folder produces recovery actions instead of restoring another cached project.
- Account recents are isolated by server and user. Cloud and linked-project recents synchronize through the account API; guest history belongs to its selected workspace library.
- Reopening the same native directory reuses its recent ID. Guest workspace navigation is restored without replacing the active external project.
- Home Recent uses subtle storage tags; editor Recent and My Library do not receive extra tags. Guest library rows have no cloud action buttons.
- Move verifies copied files, updates the library's saved directory handle, and only then removes the source. Failed copy or history persistence keeps the source.
- Schema v2 Naming normalization deduplicates category IDs while preserving entries, source data, extension fields and category order.
- Validation: 155 root tests, 22 server tests, and the isolated database browser suite pass. The browser suite covers local open/cancel/upload, account retention, selected-folder reload, guest library restoration, linked saving, and recovery.
