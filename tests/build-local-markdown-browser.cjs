'use strict';
const fs=require('node:fs'),path=require('node:path');
fs.mkdirSync(path.join(__dirname,'../tmp'),{recursive:true});
fs.copyFileSync(path.join(__dirname,'fixtures/local-markdown-browser.html'),path.join(__dirname,'../tmp/storage-browser-test.html'));
console.log('Markdown browser fixture ready');
