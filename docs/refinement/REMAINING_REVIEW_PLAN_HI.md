# बची समीक्षा और प्रमाण की प्राथमिकताएँ

बैच 09 update: [isolated परिणाम](BATCH_09_REVIEW_HI.md) में facts/metadata findings पुष्ट और blocked API bypass वापस लिया गया है। नीचे पुरानी priority list का blocked item अब reproduced protection/closed allegation है; future defense-in-depth अलग consideration है।

## Coverage reconciliation — 2026-12-10

[प्रति-file index](COVERAGE_INDEX_HI.md) और [machine-readable record](COVERAGE_INDEX.json) तैयार हैं। 225 baseline code files में 18 पर explicit full-source claim, 45 partial/mentioned, 26 structural-only, 74 unreviewed, 1 snapshot-only और 61 test-source-unreviewed हैं। ये categories mutually exclusive हैं; test-source status test pass/fail नहीं बताता।

64 finding headings में bugs, risks, duplication candidates और keep/no-removal decisions शामिल हैं। इन्हें 64 bugs न कहें। Batch links exact reviewed scope और evidence देते हैं; मात्र filename mention को actual partial semantic coverage भी न मानें। Function-range coverage पुराने records में पूरी नहीं है; नए reviews में function groups स्पष्ट दर्ज करें।

सभी 225 current file hashes initial inventory से समान मिले। इसका अर्थ initial working tree के user changes सुरक्षित हैं; clean Git tree नहीं। Audit utilities/config/docs अलग supplemental scope में हैं। Inventory regenerated नहीं की गई ताकि original baseline न खोए।

## अगले छोटे batches

| क्रम | समीक्षा सीमा | पहले जुटाने वाला प्रमाण |
|---|---|---|
| 09 | High-risk findings का isolated reproduction | B05 facts save/reload; B07 blocked direct access; B02 failed-read metadata preservation |
| 10 | Folder mutation और document ownership | sibling retained-tab move/delete guard; delayed raw import; same-realm save/switch race |
| 11 | Editor remainder | processing worker full semantics; virtual selection, history failure recovery, IME event lifecycle और autoscroll |
| 12 | Naming/details remainder | alias editing/portable transfer, source repair, facts read/write, graphs, cache invalidation |
| 13 | Storage/repository remainder | working-store internals, project-data, sync identity, local files/Markdown और cache reset lifecycle |
| 14 | Server remainder | every operation authorization/validation, admin roles, links/recents, SQL migration compatibility और staged retry faults |
| 15 | Page/UI remainder | News full controller, home/library/create paths, overview/AI prototype और shared UI helpers |
| 16 | Browser/CSS matrix | representative pages/themes/breakpoints; keyboard/focus, reduced motion, overlays और mobile keyboard |
| 17 | Test/config/doc reconciliation | tests/harness purpose and safe execution; commands/dependencies; PROJECT.md final per-file systems |

इन labels का उद्देश्य बाकी काम को सीमित रखना है; हर बड़े क्षेत्र को आवश्यकता अनुसार और छोटे chunks में पूरा करें। एक batch नाम से पूरे क्षेत्र को verified न करें। हर source-reviewed entry के public/global APIs, settings readers/writers और participating system IDs final documentation में जोड़ें।

## पहले के निष्कर्ष दोबारा कसौटी पर

- Source gap को fix से पहले actual reachable path और independent isolated fixture से validate करें। Example: blocked SQL predicate probe full HTTP authorization test नहीं था।
- Facts missing-writer finding में dedicated file, legacy manifest, pins/rename और empty-set save का disk round-trip चाहिए।
- Draft read-error finding में writer attempt पुष्ट था; user-data overwrite actual नहीं हुआ। Fixture से before/after bytes और failure containment जाँचें।
- UI/IME/selection/CSS findings के लिए VM helper पर्याप्त नहीं। Browser verification अलग record होगी।
- Repeated origin/schema/profile/identity issues को एक overarching issue में consolidate कर सकते हैं, पर original IDs और differences न खोएँ।

## सुरक्षित निष्पादन

Product code/config अभी अपरिवर्तित रहें। Reproductions disposable in-memory या test workspace पर हों; real project folder delete/move/reset, live DB migrations और actual account changes न करें। Fixtures और audit scripts review-only scope में अलग रखें। Tests तभी दोहराएँ जब नए evidence/change के लिए आवश्यक हों। Token बचाने के लिए index से unreviewed/changed files चुनें और targeted ranges पढ़ें।

Final PROJECT.md तभी verified कहा जाएगा जब हर product file की जिम्मेदारियाँ और system count evidence सहित हों। अभी coverage index authoritative progress map है। Backend/frontend division और fixes इस review-only काम से अलग रहेंगे।
