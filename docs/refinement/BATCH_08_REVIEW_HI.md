# बैच 08 — Remaining pages, CSS और coverage

तिथि: 2026-12-10। Product code/config और user data नहीं बदले। [Read-only CSS inventory, coverage signals और probe](BATCH_08_EVIDENCE.json); command `node scripts/refinement-batch08.mjs`। Audit report/script/ledger ही जोड़े गए।

## दायरा और स्थिति

Home responsive viewport helper पूरा source पढ़ा; overview shared escaping/template utility, AI page storage/render/audit simulation और News save/source/restore-related paths targeted पढ़े। CSS में base/theme overrides, project tabs, home responsive, cloud login और News/AI styles के selected responsive/focus/motion rules पढ़े। सभी 26 CSS files का structural inventory बना; हर selector का computed cascade/visual behavior deeply verified होने का दावा नहीं।

आठ batches पूरे होने का अर्थ पूरे repo की हर file की semantic समीक्षा पूरी होना नहीं है। अधिकांश बड़े modules targeted/partial हैं। Final PROJECT.md के verified system counts अभी तैयार नहीं हैं।

## Findings

### B08-R3-01 — AI overview cached projects का डेटा मिला सकता है

**VM से पुष्ट; मध्यम correctness/scope risk।** `ai-agents.js:112` पूरे localStorage keys scan करके naming/facts चुनता है; active stable project/account scope नहीं। `lm_ai_desk_state:*` का first match और naming/facts का बाद का matching record लिया जा सकता है। Fixture title Project A, displayed naming entry B मिला। Rendering text escape करता है; इस probe से XSS सिद्ध नहीं।

Plan: explicit project context और canonical scoped read service; no selection पर honest empty/prototype state। Browser caches को authoritative project न मानें। Cross-account switch और same-title projects tests चाहिए।

### B08-R3-02 — AI audit परिणाम hard-coded simulation हैं

**Source-confirmed; मध्यम UX accuracy।** `ai-agents.js` delayed steps में “0 conflicts”, naming integrity और “100% Canon Compliant” जैसे fixed results लिखता है। Reviewed audit path actual model/API analysis नहीं करता। Prototype होना known architecture context है; page messages real verification जैसे लग सकते हैं। Plan: simulation/demo state स्पष्ट करें, वास्तविक निष्कर्ष की तरह न दिखाएँ। अभी UI नहीं बदली; यह working AI integration का regression नहीं है।

### B08-R3-03 — News local-folder save failure को cloud-pending बताता है

**Source-confirmed message branch; मध्यम।** `00-news-editor.js:1132` localStorage write के बाद savedOnDevice=true करता है, फिर workspace file save await करता है। Folder write fail हो तो catch उसी flag से “cloud sync pending”/“Server save बाकी” दिखाता है, चाहे cloud session न हो। Browser copy होना सम्भव है लेकिन actual failed destination गलत बताया जाता है। Plan: browser/folder/cloud phases के explicit result labels; quota, permission, local file failure और offline cloud cases अलग जाँचें।

### B08-R3-04 — News workspace read errors missing data जैसा fallback देते हैं

**Source-confirmed behavior; conditional persistence risk।** `readWorkspaceNewsState:340` parse/permission/NotFound सभी में null देता है (कुछ errors log होते हैं)। Browser fallback normal missing file के लिए उचित हो सकता है; malformed/unreadable existing file के लिए बाद की autosave policy source validation माँगती है। Full overwrite scenario reproduce नहीं हुआ। Plan: missing बनाम unreadable/corrupt states अलग; fallback data से automatic disk replacement से पहले explicit recovery decision।

### B08-R2-01 — CSS duplicate fallbacks और cascade intentional हैं

26 CSS files में literal `!important` occurrences=351। यह count risk signal है, bugs या removable rules की संख्या नहीं। `99-theme-overrides.css` का header intentional base color overrides बताता है। Tabs CSS में prompt iframe, visibility और hidden guards; home responsive में min-width:0, wrapping और visualViewport variables हैं। Plan: page/theme/breakpoint computed-style fixtures के बाद component tokens/cascade ownership तय करें। Selector को JS dynamic class/ID aliases से अलग खोजे बिना unused न मानें।

### B08-R3-05 — CSS/browser regression coverage सीमित है

**Coverage gap; UI bug प्रमाणित नहीं।** Keyword scan में root/server test sources में `theme`=0 और `ai-agents`=0 references मिले; `news`=5, `responsive`=2। यह test coverage प्रतिशत या absence का पूर्ण प्रमाण नहीं; indirect tests/harness हो सकते हैं। 15 CSS files में अपना reduced-motion query नहीं; global/inherited rules या animation absence के कारण यह सामान्य भी हो सकता है। कोई blanket accessibility failure घोषित नहीं।

Plan: screenshot/computed styles + keyboard checks की matrix: सात root pages × light/dark/अन्य supported themes × 360/768/940/1280 widths; zoom 200%, mobile keyboard, focus/contrast, modal/iframe stacking और reduced motion। पहले representative flows, फिर change-specific expansion। Browser screenshots इस batch में नहीं लिए।

### B08-R1-01 — कोई safe deletion मंजूर नहीं

AI prototype, overview scenarios, redirect/focus shells और CSS theme fallback को feature-usage निर्णय के बिना obsolete नहीं मानना। Hidden iframe CSS safety, scroll wrappers और mobile duplicate declarations को source frequency के आधार पर न हटाएँ। No removal approved।

## Verification

`node --test tests/cloud-home-visibility.test.js tests/local-file-opening.test.js tests/part-details-action-height.test.js tests/project-tabs.test.js`: **33/33 Node test entries pass**, failures/skips 0। Audit script syntax valid। यह real News save, AI interaction या visual theme certification नहीं।

Baseline comparison: scanned assets/tests/server src/tests/migrations में original inventory hashes से changed=0, added=0। Scope excludes root HTML, audit scripts, docs/config और deleted-file check; इसे पूरे working-tree unchanged होने का प्रमाण न मानें। Existing user changes original inventory का हिस्सा थे और सुरक्षित हैं।

## Coverage handoff

| क्षेत्र | अब तक की स्थिति | आवश्यक बाकी काम |
|---|---|---|
| Boot/config | targeted server/HTML checks | live HTTPS, startup error matrix |
| Storage/settings | critical I/O paths और mock failures | complete big-module review; actual IDB/permission/rollback |
| Library/tabs/session | tab/session source reviewed; library partial | multi-window native folder, destructive action safety |
| Core editor | targeted Hindi/history/pipeline | complete selection/autoscroll/worker semantics; real IME |
| Naming/details | matcher/policy/memory reviewed; बाकी partial | alias transfer, graphs, source repair, facts round-trip |
| Import/promote | commit/cancel/parser paths | exhaustive crash/reopen/cancel and DOCX fidelity |
| Cloud/linked/server | shared guards/transactions targeted | all storage ops, roles/migrations, live conflicts |
| Remaining pages/CSS | structural + selected semantic paths | News full controller; AI interactions; visual/keyboard matrix |

प्रति-file initial register अभी pending है; batch reports scoped status का authoritative progress record हैं। इसे final verified file/system documentation में बदलने से पहले हर unreviewed function group assign करना होगा। Inventory hashes या test passes को complete source review में upgrade नहीं करना है।

## अगली कार्ययोजना

अगले चरण में coverage reconciliation करें: सभी 225 initial code files + बाद में आए audit utilities/config की भूमिका; full/partial/unreviewed status, reviewed function ranges और open evidence links का एक index। फिर बचे semantic reviews/isolated regression reproductions छोटे batches में करें। High-priority pending: facts durable save, blocked authorization, metadata read overwrite, sibling-tab folder removal और same-realm editor save race। Product fixes और backend/frontend division अभी शुरू नहीं। Historical regression प्रमाणित नहीं।
