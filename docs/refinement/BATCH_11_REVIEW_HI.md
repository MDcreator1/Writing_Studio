# बैच 11 — Core editor की बची समीक्षा

Evidence चलाएँ: `node scripts/refinement-batch11.mjs`। चार VM checks और 35 संबंधित Node tests पास। VM ने वास्तविक source functions चलाए और DOM, animation तथा materialization dependencies को नियंत्रित stubs दिए। वास्तविक browser, native selection, OS Hindi IME और scroll geometry की पुष्टि बाकी है।

## B11-R3-01 — Processing worker में invalid numeric entity

`editor-processing-worker.js:9` finite numeric value को Unicode range जाँचे बिना decode करता है। Fixture में out-of-range entity पर worker ने एक failed response दिया। Batch 04 का समान निष्कर्ष HTML bridge worker के लिए था। दोनों decoders के लिए browser-compatible entity fixtures साझा करें। Processing worker का message dispatch, HTML/text conversion, stats और name matching source समीक्षा में आए।

## B11-R2-01 — Worker और साझा Naming matcher की boundaries अलग

Processing worker की name boundary Unicode combining marks को शब्द का हिस्सा नहीं मानती। VM में `रामः` के अंदर `राम` एक match मिला। Shared matcher की boundary marks को शामिल करती है। पहले तय करें कि worker stats और Naming search में समान व्यवहार चाहिए या अलग। तब Hindi suffix, nukta और alias fixtures से तुलना करें।

## B11-R3-02 — Virtual selection continuation में पुरानी selection का जोखिम

`01g-trash-drafts-virtualization.js:1258` materialization promise पूरी होने के बाद captured selection restore करती है। इस continuation में current document identity फिर जाँची नहीं जाती। VM में A की pending operation को B active होने के बाद सफल दिखाने पर restore callback B में चला। Actual materializer और Ctrl+A में अतिरिक्त guards हैं। Fixture continuation की सीमा दिखाता है। वास्तविक UI में A → B या A → B → A switch पर इसकी पहुँच बाकी है। Window के बाहर endpoints को restore helper reject करता है और backward direction को browser support मिलने पर वापस लगाता है।

## B11-R3-03 — Undo/redo recovery के deferred caret पर document guard

`01b-history-auto-scroll.js:123` का delayed caret restore history restore sequence देखता है। Source search में sequence की increment नई history restore पर मिली। Document switch के लिए अलग generation check इस callback में नहीं मिला। Batch 04 का failed-restore index issue भी खुला है। Browser में undo के तुरंत बाद switch, selection move और redo जाँचें। दोनों documents में caret और history index अलग track करें। Stale caret का वास्तविक browser reproduction बाकी है।

## B11-R3-04 — Hindi IME के बाद deferred repair

`00-hindi-unicode-input.js:1001` composition समाप्त होते ही repair को अगले animation frame पर भेजता है। Repair पर `canEdit` check है और NFC normalization उसके बाद चलता है। Pipeline keydown में composing event या keyCode 229 को सुरक्षित path देता है। जोखिम अगले frame से पहले नया document या composition शुरू होने का है, जैसा बैच 04 में दर्ज है। Hindi helper tests पास हुए। वास्तविक IME event order, committed text, caret और एक composition के undo की जाँच browser में बाकी है।

## B11-R3-05 — Autoscroll में पुराने animation को no-op रोकता नहीं

`01b-history-auto-scroll.js:830` नया target वर्तमान position से 0.5 px के भीतर होने पर पुराने animation को cancel करने से पहले लौटती है। VM में pending frame 42, current/target 50 पर return false और cancel calls 0 मिले। यदि caller इस no-op से पुरानी गति रोकने की अपेक्षा करता है तो animation जारी रह सकती है। `01c-auto-scroll-find.js:217` selection transaction और manual override पर अलग cancel path रखती है। Browser में animation के दौरान नया caret target, wheel override और band boundaries जाँचें।

संग्रहित history, IME markers, manual-scroll override और worker fallback को बनाए रखने का निर्णय है। बदलाव केवल audit script और दस्तावेज़ों में किए गए।
