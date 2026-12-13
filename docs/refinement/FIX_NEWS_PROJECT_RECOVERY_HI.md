# News folder save और project creation recovery

News की browser copy save होने और folder write विफल होने पर अब `Saved in browser • folder save failed. Retry Save.` दिखता है। Folder save की पुष्टि read-back के बाद होती है। Corrupt article फ़ाइल पर save रुकता है और उसके bytes सुरक्षित रहते हैं। उसी session में असफल पहली write से बनी खाली फ़ाइल को Save से retry किया जा सकता है।

Story, Novel और News creation अब उसी workspace और नाम में pending setup को फिर इस्तेमाल करती है। Verified seed फ़ाइलें जस की तस रहती हैं। अगर किसी seed को बाहर से बदल दिया गया है, तो retry रुकती है। Manifest आख़िर में लिखकर verify होता है। Linked setup में local seed पूरा होने के बाद sync fail हो तो संदेश local save और pending sync की स्थिति बताता है।

**39/39 संबंधित checks पास।** Fixtures में News folder write failure, Save retry और corrupt bytes preservation जाँचे। Novel और News दोनों के लिए manifest write failure के बाद उसी folder में retry, बदली seed का संरक्षण और verified seed को दोबारा लिखने से बचाव जाँचा। `git diff --check` भी पास रहा।

```powershell
node --test tests/news-project-recovery.test.js tests/project-library.test.js tests/project-library-actions.test.js tests/storage-integration.test.js
```

Pending creation की जानकारी page session में रहती है। Browser reload या crash के बाद automatic resume उपलब्ध नहीं है। वास्तविक folder permission बदलने और linked sync retry का browser round-trip इस run में शामिल नहीं था।
