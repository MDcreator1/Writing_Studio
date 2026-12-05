const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('document opening affects only the editor, rejects overlapping loaders and releases after paint',async()=>{
 const editor={inert:false},wrap={children:[],attrs:{},append(node){this.children.push(node);},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}};
 let releasePaint;
 const root={LmEditorStartup:{afterPaint:()=>new Promise(resolve=>{releasePaint=resolve;})},LmLocalFileProject:{active:()=>false}};
 const document={getElementById:id=>id==='editor'?editor:id==='editor-wrap'?wrap:null,createElement:()=>({setAttribute(){},querySelector:()=>({textContent:''}),remove(){this.removed=true;}})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/shared/js/06ac-document-opening.js'),'utf8'),{window:root,document});
 const api=root.LmDocumentOpening,token=api.begin('Chapter One');assert.equal(editor.inert,true);assert.equal(wrap.children.length,1);assert.equal(api.begin('Chapter Two'),null);
 const pending=api.end(token);assert.equal(token.overlay.removed,undefined);releasePaint();await pending;
 assert.equal(token.overlay.removed,true);assert.equal(editor.inert,false);assert.equal(api.active(),false);assert.equal(wrap.attrs['aria-busy'],undefined);
 root.LmLocalFileProject.active=()=>true;assert.equal(api.begin('Local file'),null);
});
