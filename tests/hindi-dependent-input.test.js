const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const scope={window:{},Intl};vm.runInNewContext(fs.readFileSync('assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js','utf8'),scope);
const api=scope.window.LmHindiUnicodeEditing;
const insert=(text,data,start=text.length,end=start)=>api.logicalHindiInsertionPlan(text,start,end,data);
for(const [text,data,expected] of [
 ['रवी','ि','रवि'],['रवी ','ि','रवी '],['','ि',''],[' ','्',' '],['ट','्','ट्'],['ट्','्','ट्'],['ट्््','्','ट्'],['की','ु','कु'],['क','ििि','कि'],['क','िीु','कु'],['क्','ि','कि'],['कि','्','क्'],['क','़़','क़'],['कं','ं','कं'],['कँ','ं','कं'],['अ','ं','अं'],['अ','ि','अ'],['A ','ि','A '],['क\n','ि','क\n'],['क','्क','क्क'],['क्','ष','क्ष'],['क्ष','ि','क्षि'],['क','ॉ','कॉ'],['क','ॄ','कॄ'],['क','ॢ','कॢ'],['','रवी ि','रवी '],['','ट्््','ट्'],['😀 ','ि','😀 ']
])test(JSON.stringify(text)+' + '+JSON.stringify(data),()=>{const result=insert(text,data);assert.equal(result.nextValue,expected);assert.ok(result.nextCaretOffset>=0&&result.nextCaretOffset<=expected.length);});
test('typing a dependent mark at a selected word boundary cannot delete the selected text',()=>{assert.equal(insert('क राम','ि',2,5).nextValue,'क राम');});
test('a replacement inside the document preserves the following text and its caret',()=>{const plan=insert('रवी आगे','ि',3);assert.equal(plan.nextValue,'रवि आगे');assert.equal(plan.nextCaretOffset,3);});
test('a repeated vowel sign retains only one mark without touching other words',()=>{assert.equal(insert('रवी बाकी','ी',3).nextValue,'रवी बाकी');});
