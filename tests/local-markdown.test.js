const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const scope={window:{},document:{addEventListener(){}}};vm.runInNewContext(fs.readFileSync('assets/shared/js/06zb-local-markdown.js','utf8'),scope);const md=scope.window.LmLocalMarkdown;
test('Markdown recognition does not change existing TXT or project formats',()=>{for(const name of ['story.md','नॉवल.MD','notes.markdown'])assert.equal(md.isMarkdown(name),true);for(const name of ['story.txt','md.txt','story.json'])assert.equal(md.isMarkdown(name),false);});
test('common Markdown formatting renders from source without modifying it',()=>{
 const source='# कहानी\n\n**वीर** और *राजा*\n\n- पहला\n- दूसरा\n\n> टिप्पणी\n\n[Link](https://example.com)\n\n<div><strong>HTML heading</strong></div>';
 const html=md.renderHTML(source);for(const tag of ['<h1>कहानी</h1>','<strong>वीर</strong>','<em>राजा</em>','<ul>','<li>दूसरा</li>','<blockquote>','<a href=','<div><strong>HTML heading</strong></div>'])assert.ok(html.includes(tag),tag);
 assert.equal(source.startsWith('# कहानी'),true);
});
test('code remains literal while HTML images are supported and executable tags are escaped',()=>{
 const source='```html\n<script>alert(1)</script>\n<img src="literal.png">\n```\n\n<img src="https://example.com/badge.svg">\n\n`**literal**`';
 const html=md.renderHTML(source);assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('&lt;img src='));assert.ok(html.includes('<img src="https://example.com/badge.svg">'));assert.ok(html.includes('<code>**literal**</code>'));
});
test('HTML README blocks retain their structure without nested generated paragraphs',()=>{
 const html=md.renderHTML('<h1 align="center">Hi 👋</h1>\n\n<p align="left">\n\n<img height="160px" src="https://example.com/stats.svg" />\n<a href="https://example.com"><img width="45" src="https://example.com/icon.svg" /></a>\n\n</p>\n\n### About Me\n\n- **Python**');
 assert.ok(html.startsWith('<h1 align="center">Hi 👋</h1>'));assert.equal((html.match(/<p\b/g)||[]).length,1);assert.ok(html.includes('<h3>About Me</h3>'));assert.ok(html.includes('<li><strong>Python</strong></li>'));
});
test('Markdown images and linked images become image nodes without modifying their URLs',()=>{
 const html=md.renderHTML('[![Python](https://example.com/badge.svg?style=flat&x=1)](https://example.com/python)');
 assert.ok(html.includes('<a href="https://example.com/python"><img'));assert.ok(html.includes('alt="Python"'));assert.ok(html.includes('style=flat&amp;x=1'));
});
test('empty and unterminated Markdown code can still be previewed',()=>{assert.equal(md.renderHTML(''),'');assert.ok(md.renderHTML('```\nraw **text**').includes('<pre><code>raw **text**</code></pre>'));});
