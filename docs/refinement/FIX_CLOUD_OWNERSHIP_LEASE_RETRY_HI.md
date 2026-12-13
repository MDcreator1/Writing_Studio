# P1 — Cloud ownership, lease और staged retry

## Missing account

Database-managed खाते की row गायब होने पर मौजूदा token से API access को HTTP 403 मिलता है। Isolated API test में खाता register करने और उसकी row हटाने के बाद यह सत्यापित हुआ।

## Lease loss

Server project lock के अंदर lease authorization करता है। Heartbeat और release में session ID के साथ account भी जाँचा जाता है। Browser में shared lease खोने पर renewal रुकता है और सक्रिय editor को सूचना मिलती है। Node tests में takeover, पुरानी lease वाली writes तथा दूसरे tab के lease को साझा करते वक्त हुई lease loss जाँची गई।

## Project transfer

Transfer में Cloud Only mode नए owner को मिलता है, पुराने account की Recent entry हटती है और पिछली lease expire होती है। API test ने तीनों परिणाम सत्यापित किए।

## Commit के बाद retry

Staged commit में project authorization के बाद उसी account और request hash की receipt मिलने पर पहले से committed response मिलता है। नया write करने के लिए वैध lease चाहिए। Test में commit के बाद staging status update विफल किया, lease takeover कराया और मूल request से retry किया। Retry ने वही revision लौटाया और staging cleanup पूरा किया।

`node --test server/tests/*.test.js tests/project-session.test.js` में **30/30 पास**। API tests ने embedded test database इस्तेमाल किया।

## 2026-12-11 — Browser और HTTPS follow-up

| केस | Headless Chrome | स्थानीय LAN HTTPS API |
| --- | --- | --- |
| Cloud ownership और missing account | Storage queue और cache isolation पास। गायब account की browser UI अलग से नहीं चलाई गई। | Owner/viewer isolation और गायब managed account पर HTTP 403 पास। |
| Lease loss | अलग browser sessions में takeover के बाद stale write अस्वीकार हुई। Offline queue ने reconnect पर retry की। | Takeover, stale lease, release और expiry checks पास। |
| Project transfer | Admin transfer UI इस harness में शामिल नहीं थी। | नए owner को Cloud Only mode मिला। पुराने owner की Recent entry हटी और पुरानी lease expire हुई। |
| Commit के बाद retry | Staging queue की retry, recovery और reopen पास। Commit और staged status update के बीच का fault HTTPS API पर चलाया गया। | Commit के बाद status update विफल कराया। Takeover के बाद retry ने वही revision लौटाया और staging cleanup पूरा हुआ। |

- **Chrome** — `node tests/build-storage-browser-harness.cjs` और `node tests/run-storage-browser-test.cjs --stability --progress` से `BROWSER_PASS`। Harness ने loopback HTTP API और synthetic data इस्तेमाल किया।
- **HTTPS** — मौजूदा storage API suite की अस्थायी प्रति production `createLanServer` wrapper, loopback HTTPS और embedded PGlite के साथ चलाई। Node ने अस्थायी test certificate पर TLS सत्यापन किया। **18/18 पास**।
- Live deployment, production PostgreSQL और Chrome से HTTPS पर end-to-end UI flows इस रन के दायरे में सत्यापित नहीं हुए।

## 2026-12-11 — Chrome से HTTPS end-to-end

Headless Chrome ने स्थानीय LAN HTTPS server से `home.html` और app का lease module secure context में लोड किया। Chrome में test certificate की public key pin की गई। Cloud requests ने browser के same-origin `fetch` से production API handler और अलग PGlite database तक का रास्ता तय किया। **18/18 checks पास।**

| केस | सत्यापित परिणाम |
| --- | --- |
| Missing account | Register और `/me` सफल हुए। Fixture account की row हटाने के बाद उसी browser token के साथ `/me` ने HTTP 403 दिया। |
| Lease loss | Takeover के बाद वास्तविक browser lease module ने listener को एक बार सूचना दी और blocking dialog खोला। Server ने पुरानी lease से write रोक दी। |
| Admin project transfer | Chrome में admin sign-in और transfer API सफल रहे। नए owner को Cloud Only mode मिला, पुराने owner की Recent entry हटी और उसकी lease expire हुई। |
| Commit के बाद retry | Server ने commit के बाद staging marker update पर fixture failure दिया। Takeover के बाद Chrome ने वही staged request दोहराई। HTTP 200 में मूल revision लौटा, revision एक बार बढ़ा और staging chunks हटे। |

Admin transfer, missing account और staged retry की जाँच Chrome से HTTPS API के जरिए हुई। इनके UI controls और status text अलग से नहीं चलाए गए। Live deployment और production PostgreSQL इस रन में शामिल नहीं थे।

## Chrome HTTPS — UI follow-up

Headless Chrome में स्थानीय LAN HTTPS server और अलग PGlite database पर तीनों UI checks पास हुए।

| UI | Chrome में देखा गया परिणाम |
| --- | --- |
| Missing account | खुले editor के account की row हटाने के बाद save पर HTTP 403 आया। Save indicator का संदेश `Cloud access required • reconnect your account` था और एक edit sync के लिए pending रही। |
| Admin project transfer | Admin ने Home के sign-in form से प्रवेश किया। `Assign project` को बिना चयन दबाने पर `Choose an active account.` दिखा। Picker में मौजूदा owner शामिल नहीं था। नया owner चुनकर `Assign project` दबाने पर project row ने नया owner दिखाया और API ने वही owner लौटाया। |
| Commit के बाद retry | Staging acknowledgement की एक विफलता के बाद save indicator ने `इस डिवाइस पर सुरक्षित • server sync बाकी` दिखाया। Retry के बाद `अंतिम save server पर synced` दिखा, pending count 1 से 0 हुआ और server revision एक बार बढ़ा। |

## प्रोडक्शन HTTPS

कॉन्फ़िगर किया हुआ instance ID और schema 11 सत्यापित हुए। LAN IP पर सीधा कनेक्शन timeout हुआ। API checks उसी listener पर loopback से चले, जिसमें कॉन्फ़िगर की गई root CA और LAN IP से TLS certificate की पहचान सत्यापित की गई।

| केस | परिणाम |
| --- | --- |
| Missing account | **विफल।** अलग QA खाते की database ID अस्थायी रूप से बदलने पर मूल ID की row गायब थी। उसी token से `/me` ने अपेक्षित 403 की जगह 200 लौटाया। मूल ID बहाल हुई और खाते की बहाली सत्यापित हुई। |
| Lease loss | **पास।** Takeover के बाद पुरानी lease का heartbeat `423 project_session_lost` लौटा और पुरानी lease की write को 423 मिला। |
| Admin project transfer | **आंशिक।** पुराने owner को 403 और नए owner को 200 मिला। पुरानी Recent सूची में प्रोजेक्ट नहीं दिखा। नए owner को Cloud Only mode नहीं मिला और पुरानी lease के रहते वह नई lease नहीं ले सका। |
| Commit के बाद retry | **पास।** सफल staged commit के बाद takeover किया और पुरानी session ID से वही commit दोहराया। HTTP 200 में मूल revision लौटा, revision एक बार बढ़ा और upload ने `committed: true` दिखाया। Commit और staging acknowledgement के बीच fault injection प्रोडक्शन में नहीं चलाया गया। |

दोनों रन के अलग QA प्रोजेक्ट API से soft-delete किए गए और सभी QA खाते retire हुए। प्रोडक्शन में तैनात code revision की पुष्टि इस रन में नहीं हुई।

## प्रोडक्शन recheck — 2026-12-11

HTTPS listener का Node process **10 दिसंबर, 16:13:27 IST** को शुरू हुआ। स्थानीय checkout का HEAD `a72e08d` है। Missing-account और transfer fixes उसके uncommitted बदलाव हैं, जिनकी source files **11 दिसंबर, लगभग 09:34 IST** को बदलीं। Capabilities API commit SHA नहीं देती, इसलिए लाइव process का सटीक Git revision अज्ञात है। Process के समय और नए QA नतीजों से तीनों fixes लाइव न होने की पुष्टि हुई।

| अलग QA fixture | लाइव परिणाम |
| --- | --- |
| Missing account | मूल account ID पर row गायब होने के बाद उसी token से HTTP 200 मिला। अपेक्षित HTTP 403। QA account ID बहाल करके access फिर सत्यापित किया। |
| Cloud Only transfer | पुराने owner को 403 और नए owner को 200 मिला। पुराने owner की Recent सूची में project नहीं दिखा। नए owner की link सूची में Cloud Only mode नहीं मिला। |
| Transfer के बाद lease | Transfer से पहले पुरानी lease मिली। Transfer सफल होने के बाद नए owner की acquire request ने `acquired: false` लौटाया। |

QA project `66af3fb1-9003-42f5-9eb9-eb5fd4a69bd1` soft-delete हुआ और तीनों QA खाते retire किए गए। इस रन में deployment या process restart नहीं किया गया।
