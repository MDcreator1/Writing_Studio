# P1.4 — Save और raw import की ownership

Local save और raw import शुरुआत में project handle, project generation और document load sequence पकड़ते हैं। Folder बदलने या दोबारा खुलने पर नई generation मिलती है। इसलिए A→B→A में उसी handle पर लौटने के बाद भी पुराना काम वर्तमान operation नहीं बनता।

- Save में naming hydration, editor flush, working-copy staging और file I/O के बाद ownership देखी जाती है। Draft, chapter, recovery और Naming metadata के अगले writes पुराने owner के बदलने पर रुकते हैं। Autosave और manual save के status updates भी guarded हैं।
- Raw import की file read और save continuation अपनी शुरुआत वाली identity देखती हैं। Stale completion नया metadata write शुरू नहीं करती, Saved नहीं दिखाती और लौटे index पर editor नहीं खोलती।
- पहले से शुरू हो चुका native write capture किए हुए A handle पर पूरा हो सकता है। Raw import के इस case में A में unindexed TXT रह सकती है। उसे हटाने का प्रयास नहीं किया जाता। Journal-based cleanup अलग recovery सुधार है। Browser-wide cross-window ordering और cloud editor save internals इस patch में शामिल नहीं हैं।

**21/21 संबंधित Node checks पास।** 13 नए isolated scenarios ने project और same-project document दोनों के A→B तथा A→B→A switches जाँचे। Working-copy stage रुकी होने पर कोई stale body या metadata write नहीं हुआ। Body write पहले से लंबित होने पर सिर्फ A के captured path पर ठीक text लिखा गया। B या लौटे हुए A के लिए metadata write, late Saved और raw-import navigation नहीं हुई। बिना switch वाले controls में A का body और metadata दोनों लिखे गए और Saved मिला। Fixtures ने वास्तविक save/import functions और fake I/O चलाया। Native browser timing और manual chapter-click flow की अलग end-to-end पुष्टि बाकी है।

```powershell
node --test tests/save-ownership.test.js tests/merge-snapshot-options.test.js tests/storage-integration.test.js tests/editor-startup-skeleton.test.js tests/draft-merge-safety.test.js
```

[मूल isolated finding](BATCH_10_REVIEW_HI.md)
