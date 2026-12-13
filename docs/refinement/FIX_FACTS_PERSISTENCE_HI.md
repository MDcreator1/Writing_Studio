# P0.1 — Facts saving और recovery

Project Details अब editor की facts service से `Story_Facts.json` पढ़ता और लिखता है। Edit और pin सीधे dedicated file में जाते हैं। खाली सूची भी उसी file में save होती है और reload पर legacy manifest या पुराने browser cache से facts वापस नहीं आते। Fact save के लिए पूरा project manifest दोबारा लिखने की जरूरत नहीं है।

Legacy migration केवल dedicated file गायब होने पर चलती है। Malformed JSON, गलत payload shape या denied read पर migration रुकती है और file को overwrite करने वाला save reject होता है। Details में save की पुष्टि write और read-back के बाद मिलती है। Cloud save का मौजूदा delegation बना है।

`node --test tests/facts-persistence.test.js tests/naming-category-normalization.test.js tests/storage-integration.test.js` में **6/6 checks पास**। Fresh VM contexts ने app के facts save/load paths चलाकर edit, pin, draft attachment, सभी facts हटाने और legacy migration के परिणाम जाँचे। Malformed JSON, गलत shape और permission failure पर fixture की मूल सामग्री समान रही। Fixtures में file I/O नकली था। वास्तविक browser folder permission और UI click-through इस जाँच में शामिल नहीं थे।

पूरी frontend suite `node --test tests/*.test.js` में **261/261 checks पास**।
