# बैच 17 — Tests, config और docs

[PROJECT.md](../../PROJECT.md) में 245 code, config और test files की भूमिका, system group और coverage दर्ज हैं। मूल 225 फ़ाइलों के hashes समान हैं। Registry में audit utilities और package/Compose config भी शामिल हैं। Git metadata, generated tmp output, dependencies, निजी env/TLS और user projects scope से बाहर हैं। प्रति-फ़ाइल subsystem counts का प्रमाण असमान है। रजिस्टर responsibility hints और खुले review paths दर्ज करता है, verified counts का दावा नहीं करता।

| काम | Command और prerequisite |
|---|---|
| Local-only UI | Root में `python -m http.server 8000`, फिर `http://localhost:8000/home.html`। Folder workflows के लिए File System Access वाला browser चाहिए। |
| Frontend Node checks | Root में `node --test tests/*.test.js`। वर्तमान run **259/259**। VM और source-contract tests भी इस संख्या में आते हैं। |
| Embedded backend | `npm --prefix server ci` dependencies तैयार करता है। `npm --prefix server test` default embedded suite चलाता है। बैच 14 में **22/22** पास हुए। `LEKHAK_TEST_DATABASE_URL` होने पर storage API tests live database mode चुनते हैं। Embedded run के लिए उसे test shell से हटाएँ। |
| PostgreSQL verification | `npm --prefix server run test:postgres` Docker और PostgreSQL 17 image से अलग disposable container में storage API suite चलाता है। इस batch में command का source देखा गया। |
| Browser storage harness | Root में `node tests/build-storage-browser-harness.cjs`, फिर `node tests/run-storage-browser-test.cjs`। Runner Windows Chrome, DevTools port 9238 और generated fixture पर निर्भर है। `--mobile`, `--legacy`, `--preview-smoke` और PGlite आधारित `--database` / `--stability` variants उपलब्ध हैं। |
| Browser Markdown harness | `node tests/build-local-markdown-browser.cjs` के बाद वही browser runner। दोनों builders `tmp/storage-browser-test.html` पर लिखते हैं। जिस suite को चलाना है उसका builder ठीक पहले चलाएँ। |
| API और LAN | `server` में `npm run migrate`, फिर `npm start` के लिए environment पहले से उपलब्ध होना चाहिए। `npm run start:lan` अलग से `.env.lan` पढ़ता है। उसी फ़ाइल से migration के लिए `node --env-file=.env.lan src/migrate.js`। HTTPS origin, TLS paths और database endpoint deployment के हिसाब से मिलाएँ। |

### Findings

- **B17-R3-01 — Test documentation पुरानी थी।** README और Working Guide में केवल merge-safety suite बचने का उल्लेख था। दोनों को वर्तमान root/backend commands और इस harness reference से अपडेट किया। Architecture summary में optional backend का मौजूदा ढाँचा दर्ज किया।
- **B17-R3-02 — Browser fixture shared output पर निर्भर है।** Storage और Markdown builder समान path overwrite करते हैं। Fixed Chrome executable और DevTools port से portable या parallel runs सीमित हैं। Runner run शुरू होने से पहले intended fixture पहचानता नहीं है। इसे harness contract में दर्ज किया।
- **B17-R3-03 — Test DB mode env से बदलता है।** Backend test command की reproducibility के लिए embedded और live modes अलग दर्ज किए। Node >=22, `pg 8.23.1` और test-only PGlite `0.5.15` का manifest/lockfile मिलान हुआ। Compose PostgreSQL 17 और loopback port mapping रखती है। Initial local-only browser UI की npm install requirement नहीं है।
- **B17-R3-04 — Coverage estimates की सीमाएँ।** Suite पास होने से native folder permissions, वास्तविक Hindi IME, touch keyboard, CSS/overlay geometry, live PostgreSQL concurrency और प्रत्येक prior race का verification नहीं मिलता। इन gaps को per-file register और batch reports से follow करें। Test count executed entries का है, source assertions या features का count नहीं।

Working product code और config में कोई बदलाव नहीं। Register दोबारा बनाने के लिए `node scripts/refinement-project-register.mjs`।
