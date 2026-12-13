# P0.2 — Draft metadata read safety

`readDraftsDataFromProject` अब केवल initial file lookup के `NotFoundError` पर खाली `Story_Drafts.json` बनाता है। पुरानी in-memory drafts उस नई फ़ाइल में नहीं जातीं। Lookup सफल होने के बाद read या parse fail हो, या JSON में drafts array न मिले, तो error caller तक जाती है। उस path पर reader metadata, draft TXT, active draft list या browser cache नहीं लिखता। पुराने array और नए `{ drafts: [...] }` formats पढ़े जाते हैं। चार entry pages के script URLs अपडेट किए ताकि browser नया reader ले।

**17/17 संबंधित Node checks पास।** आठ नए fixture tests ने corrupt JSON, invalid structure, lookup और read permission failures, transient read error, lookup के बाद `NotFoundError`, missing-file initialization और valid formats जाँचे। Failure cases में metadata और TXT byte-for-byte समान रहे। Missing case में केवल खाली metadata लिखी गई। Fixtures ने वास्तविक reader/writer functions को नकली file handles के साथ चलाया। वास्तविक browser permission prompt इस run में नहीं चला।

```powershell
node --test tests/draft-metadata-read.test.js tests/storage-integration.test.js tests/project-startup-restore.test.js tests/local-file-opening.test.js
```

[मूल isolated finding](BATCH_09_REVIEW_HI.md)
