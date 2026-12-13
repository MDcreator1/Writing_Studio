# P1.3 — खुले project folders की move/delete रोक

Library move/delete अब वर्तमान editor और उसी tab host के queued, opening, open और closing project records में folder पहचान जाँचती है। `isSameEntry()` अलग handles से उसी native folder को पहचानती है। Opening tab की पहचान अभी उपलब्ध न हो तो कार्रवाई के लिए उसके तैयार होने का इंतजार करना पड़ता है।

Move/delete में शुरुआती जाँच और source हटाने से पहले दोबारा जाँच है। Home recents से local folder हटाने वाले path पर भी यही रोक है। बंद project में मौजूदा copy verification, history update और source removal क्रम रहता है। यह guard एक ही tab host के भीतर है। अलग browser windows, दूसरे processes और native filesystem races का समन्वय इस बदलाव के दायरे से बाहर है।

**63/63 संबंधित Node checks पास।** नए fixtures में pending open, open और pending close पर matching folder रुका। Close पूरा होने पर वही folder फिर उपलब्ध हुआ। अलग folder का control और बंद project के सामान्य move/delete checks पास हुए। Move और delete दोनों के लिए library ने blocked fixture में confirmation या removal तक जाने से पहले रोक लगाई। Tests ने नकली handles इस्तेमाल किए।

```powershell
node --test tests/project-tabs.test.js tests/project-library-actions.test.js tests/project-library.test.js tests/storage-integration.test.js
```

[मूल isolated finding](BATCH_10_REVIEW_HI.md)
