# P1.5 — Markdown recovery और cache reset

- Native Markdown write सफल होने के बाद recovery acknowledgement fail हो तो save सफल रहता है और अलग cleanup संदेश आता है। उसी text को फिर Save करने या reopen करने से recovery record reconcile होता है। Retry में disk text/hash की जाँच होती है और पहले से saved TXT दोबारा नहीं लिखी जाती। मूल file बदलने पर existing conflict protection लागू है।
- Project cache और dictionary reset disk reads का इंतज़ार करते हैं। Permission, parsing या read failure पर success की जगह retry संदेश आता है। इस स्थिति में reset की key/database deletion नहीं चलती। पहले से सफल project reads अपने cache अपडेट कर सकती हैं। Dictionary load valid disk payload के बाद होता है। Missing dictionary file खाली dictionary का सामान्य case है।
- व्यापक cache reset folder connections, Markdown recovery और working edits वाली databases सुरक्षित रखता है। Pending work guard confirmation के बाद फिर चलता है।

**27/27 संबंधित checks पास।** नए fixtures ने Markdown acknowledgement failure के बाद Save तथा reopen से retry जाँची। दोनों में native write count एक रहा। Project और dictionary reset ने disk failure पर error दिखाया, key/database deletion टाली और access लौटने पर success दिया। Global reset की protected database सूची भी जाँची।

```powershell
node --test tests/markdown-cache-recovery.test.js tests/local-markdown.test.js tests/local-files.test.js tests/draft-metadata-read.test.js tests/storage-integration.test.js
```

Failure injection में fake native I/O और IndexedDB इस्तेमाल हुए। वास्तविक browser permission और quota transitions की अलग जाँच बाकी है।
