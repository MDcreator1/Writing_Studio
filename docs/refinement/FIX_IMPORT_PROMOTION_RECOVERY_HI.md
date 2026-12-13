# P1.5 — Raw import और promotion recovery

Raw import में नई TXT और `Story_Drafts.json` अब एक journal batch में लिखी जाती हैं। पहले से मौजूद TXT और malformed draft metadata पर import रुकता है। Commit से पहले write या ownership check विफल हो तो बदली फ़ाइलें rollback होती हैं। Editor सूची, Saved status और navigation सफल commit एवं current ownership पर निर्भर हैं।

| चरण | परिणाम और retry |
|---|---|
| Journal setup | Verification fail हो तो setup journal हटता है। इस समय project files में बदलाव शुरू नहीं हुए होते। Cleanup भी fail हो तो उसी page में recovery retry उपलब्ध है। |
| Body, metadata या commit marker | पुरानी metadata बहाल होती है और इस operation की नई TXT हटती है। Promotion में source drafts commit तक सुरक्षित रहते हैं। Rollback अधूरी रहे तो recovery pending बताई जाती है। |
| Verified commit के बाद | Data saved रहता है। Journal या पुरानी source files का cleanup fail हो तो अलग संदेश आता है। Reopen पर committed journal cleanup retry करता है। Raw import में marker के दौरान owner बदलने पर उस commit का डेटा मूल project में रहता है और stale editor में Saved नहीं लगाया जाता। |
| Saved data, UI refresh failed | Raw import का संदेश बताता है कि draft save हो चुका है और editor refresh के लिए project दोबारा खोलना है। |

**38/38 संबंधित Node checks पास।** नये fake-file fixtures ने import और promotion दोनों में initial journal, body, metadata, commit marker और cleanup failure चलाए। इनमें marker write के बाद injected failure, अधूरी rollback की retry, ownership बदलने पर TXT rollback और committed cleanup on reopen शामिल हैं। Existing save ownership, promotion, merge और storage integration checks भी पास हुए।

```powershell
node --test tests/import-promotion-recovery.test.js tests/save-ownership.test.js tests/draft-batch-promotion.test.js tests/draft-merge-safety.test.js tests/storage-integration.test.js
```

वास्तविक browser crash और native permission transitions की जाँच बाकी है। अगर initial journal अधूरा रह जाए, उसे हटाना भी fail हो और page बंद हो जाए, तो same-page retry callback उपलब्ध नहीं रहेगा। पहले के imports की पहले से मौजूद orphan TXT को पहचानकर हटाने का काम इस fix में शामिल नहीं है।
