# बैच 01 — Startup, configuration और boot boundaries

समीक्षा: 2026-12-10। स्थिति: इस सीमित बैच की source समीक्षा और targeted checks पूरे; browser, live HTTPS और real database end-to-end सत्यापन शेष। Product code/config में कोई बदलाव नहीं। नए audit scripts और reports ही जोड़े गए। पहले से मौजूद working-tree changes सुरक्षित रखे गए।

## दायरा और साक्ष्य

पूरी source समीक्षा: `server/src/start.js`, `db.js`, `migrate.js`, `lan.js`, `server/package.json`, `server/compose.yaml`, focus/local-file HTML shells और editor boot hook। `http.js` में configuration/auth प्रवेश से session validation तक की समीक्षा हुई; शेष routes इस बैच में reviewed नहीं हैं। Home init tail और cloud-administration credential lookup dependency के रूप में पढ़े गए, पूरे modules नहीं।

सात root HTML files का script/style graph और inline-script syntax जाँचा गया। विशाल HTML templates और हर handler की semantic correctness अभी लंबित है। `.env` secrets, private keys और user documents नहीं पढ़े गए।

[मशीन साक्ष्य](BATCH_01_EVIDENCE.json) में HTML load order, hashes, missing/duplicate references और isolated API probes हैं। Probe का `Origin=null` label मतलब header अनुपस्थित है; literal `Origin: null` नहीं। Static references की उपलब्धता correct execution order का पूर्ण प्रमाण नहीं है।

## निष्कर्ष रजिस्टर

### B01-R3-01 — startup docs वर्तमान architecture से पीछे हैं

**पुष्ट; मध्यम।** `docs/ARCHITECTURE.md:7` backend service/ES-module graph न होने का दावा करता है, जबकि server ES modules और PostgreSQL adapter मौजूद हैं। `WORKING.md` local HTTP start बताता है, cloud login same-origin `/api/v1/login` और `location.origin` उपयोग करता है (`06p-database-panel.js:1176,1196`)। Local-only static flow सही हो सकता है, cloud login के लिए पर्याप्त नहीं। योजना: local-only और backend HTTPS startup/requirements अलग स्पष्ट करें; कोई working local flow हटाना नहीं।

### B01-R3-02 — origin hostname और whitespace पर निर्भर configuration

**पुष्ट behavior; मध्यम configuration risk।** `start.js:39` comma split के बाद trim नहीं करता; `http.js:63` exact includes जाँचता है, same-origin को implicit छूट नहीं है। Probe: localhost allowlist पर localhost=200, 127.0.0.1=403; header अनुपस्थित=200। यह allowlist enforcement है, अपने आप auth bug नहीं। पुराने origin-denied incident से मेल खाता है। योजना: entries trim/validate, exact startup origin guidance; wildcard या blanket bypass नहीं। जाँच: whitespace, explicit allowed/denied, preflight और HTTPS same-origin POST। Live `.env`/running process की स्थिति इस बैच में नहीं बदली/प्रमाणित की गई।

### B01-R3-03 — valid JSON `null` login पर 500

**isolated probe से पुष्ट; मध्यम।** `http.js` में `jsonBody()` null स्वीकारता है, फिर `body.username` property access throw करता है। `/api/v1/login` पर body `null` से sanitized 500 मिला। सामान्य login UI object भेजता है इसलिए उसका path नहीं टूटता; malformed payload validation कमजोर है। योजना: login/register body plain-object guard, फिर field validation; null/array/scalar/invalid JSON और valid login checks। अभी fix नहीं लगाया।

### B01-R3-04 — schema readiness में केवल maximum version

**source से पुष्ट सीमा; conditional risk।** `start.js:31` केवल `max(version)` को 11 से compare करता है। Migration history में बीच की entry गायब हो और max=11 रहे तो startup guard नहीं पकड़ता। `db.js` migration runner हर absent version देखता है; सामान्य transaction-based migrations से gap पैदा होना यहाँ प्रमाणित नहीं हुआ। योजना: exact expected version set check; empty/newer/gapped/compatible histories isolated DB में जाँचें। Live DB का defect या पुराना regression घोषित नहीं।

### B01-R3-05 — listen failures पर database cleanup स्पष्ट नहीं

**source से पुष्ट gap; low/medium।** `start.js:50` का `listen` setup try/catch के बाहर है और server `error` handler नहीं है। EADDRINUSE जैसे async failure में readiness message नहीं आएगा, process uncaught error से बंद हो सकता है; graceful pool cleanup सुनिश्चित नहीं। योजना: explicit listen error/cleanup और readable bind error। Occupied port test अलग child process में करें; user के चल रहे server को बंद न करें।

### B01-R3-06 — CLI/configuration के दो अलग env flows

**पुष्ट operational contract; मध्यम।** `start:lan` `.env.lan` पढ़ता है; `start` और `migrate` उसे स्वतः नहीं पढ़ते। Compose `.env` से password/port लेता है और default 5432 है, जबकि app का DATABASE_URL स्वतंत्र है। केवल फ़ाइल में key होने से हर command को value नहीं मिलती। योजना: documented explicit env-file migration command और app/DB port consistency check; credentials copy/output नहीं। मौजूदा deployment flows बदलने से पहले compatibility जाँचें।

### B01-R1-01 — हटाने के लिए कोई सुरक्षित candidate मंजूर नहीं

`local-file-editor.html` छोटा redirect है, unused editor नहीं: `file` query को home के `localFileImport` में बदलता है। Focus shell iframe/query forwarding और `lmFocusPage/lmFocusShell` contract रखता है। इन्हें रखना है। `http.js` का `accountByName` login lookup में उपयोग नहीं होता लेकिन duplicate configured usernames की validation करता है; dead Map मानकर हटाना गलत होगा। Numeric script order और backward-compatible entry routes को preserve करें।

### B01-R2-01 — credential hashing consolidation की सीमा

**candidate, duplicate defect प्रमाणित नहीं।** `start.js` admin override पर synchronous scrypt, HTTP login पर asynchronous scrypt, cloud-administration credential update पर synchronous scrypt उपयोग करता है। Salt/hash format साझा है पर execution context अलग है। योजना: अगले auth batch में shared format/validation helpers पर विचार, request-path blocking की अलग समीक्षा; startup hashing को blindly async abstraction में न बदलें। `adminEnvKey` persisted credentials चयन का हिस्सा है; random salt/hash से इसे replace न करें।

### B01-R3-07 — Home boot में बाद की स्वतंत्र operations क्रमबद्ध हैं

**समीक्षा संकेत; runtime failure अप्रमाणित।** `00-home-page.js:208` पर `resumeUpload()` के बाद `importLegacy()` awaited है, दोनों ऊपर के restore try/catch के बाहर हैं। पहला reject करे तो दूसरा नहीं चलेगा। Modules के अपने error contracts अगली batch में पढ़ने हैं; इसे अभी confirmed user-facing bug न मानें। यदि दोनों स्वतंत्र हों तो अलग failure containment और retry UI की योजना बनाएं।

## प्रारंभिक file/system map

गिनती इस batch में पहचानी गई अलग जिम्मेदारियों की है; पूरे app की अंतिम system counts नहीं। Cross-file सिस्टम को PROJECT.md में stable ID से जोड़ा जाएगा।

| फ़ाइल | जिम्मेदारियाँ / subsystem count | स्थिति |
|---|---|---|
| server/src/start.js | env account bootstrap; admin override; schema readiness; API/TLS composition; listen/shutdown — 5 | source reviewed |
| server/src/db.js | pool/client lifecycle; transaction-based versioned migration — 2 | source reviewed |
| server/src/migrate.js | migration CLI/env guard और cleanup — 1 | source reviewed |
| server/src/lan.js | TLS composition; API dispatch; static allowlist/containment; MIME/HEAD streaming — 4 | source reviewed; live TLS pending |
| server/src/http.js | configuration/auth/origin/request-body/session boundary — 5 scoped areas | partial; बाकी routes लंबित |
| server/package.json | runtime/dependencies; command contracts — 2 | reviewed; lockfile versions spot-checked |
| server/compose.yaml | isolated DB binding; persistent volume; healthcheck — 3 | reviewed; Docker नहीं चलाया |
| story-novel-focus-editor.html | query-preserving focus iframe; noscript fallback — 2 | shell source reviewed |
| local-file-editor.html | legacy URL redirect — 1 | source reviewed |
| assets/pages/story-novel-project-editor/js/04-editor-boot.js | DOMContentLoaded init registration — 1 | reviewed; init implementation अलग batch |
| home.html | boot/style references | structural only |
| story-novel-project-editor.html | boot/style references | structural only |
| project-details.html | boot/style references | structural only |
| news-article-editor.html | boot/style references | structural only |
| ai-agents.html | boot/style references | structural only |

LAN static paths में realpath/containment और allowlist मौजूद हैं; traversal या secret-file serving का प्रमाण नहीं मिला। इन्हें cleanup में कमजोर न करें। Startup schema guard migration लागू नहीं करता; automatic production migration इस समीक्षा का हिस्सा नहीं है।

## जाँच परिणाम

- `node scripts/refinement-batch01.mjs`: 7 HTML pages; missing script/CSS paths 0; duplicate script loads 0; 5 server source + extracted inline JS syntax failures 0। API probes in-memory mock DB और ephemeral localhost port पर हुए; user DB access नहीं।
- `node --test server/tests/limits.test.js`: 1/1 pass; preflight, payload/rate limits और sanitized failure baseline।
- `node --test tests/editor-startup-failure.test.js tests/editor-startup-skeleton.test.js tests/project-startup-restore.test.js`: 12/12 pass। ये focused behavior/source-contract checks हैं; पूरे browser flow का विकल्प नहीं।
- Browser/manual login, real TLS certificate, real PostgreSQL, failure recovery और full suite इस batch में नहीं चले। कोई feature regression reproduced नहीं हुआ; ऊपर के source gaps को historical regression नहीं कहा गया है।

## अगला कदम

Storage/settings batch में foundation, state normalizers, document-state और restore/autosave contracts पढ़ें। Home operation isolation और dependency graph के unresolved edges साथ जाँचें। R3 fixes अभी लागू नहीं हैं; हर fix का छोटा patch, relevant regression check और compatibility evidence जरूरी है।
