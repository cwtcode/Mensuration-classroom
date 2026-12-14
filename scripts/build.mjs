import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const modules = ['content','art','stories','engine','rewards','ui','progress','connected','sandbox-model','sandbox','events'];
const [style, ...sources] = await Promise.all([
  readFile('src/style.css', 'utf8'),
  ...modules.map(name => readFile('src/'+name+'.js','utf8')),
]);
const catalog = runInNewContext(sources[0]+'\n'+sources[3]+
  '\nJSON.stringify({sections,tutorialPlans,lessons:lessons.map(list=>list.map(({key,r,kind,level,quiz})=>({key,r,kind,level,quiz})))})');
const payload = Buffer.from('document.currentScript.remove();\n'+sources.join('\n')).toString('base64');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#183f38"><title>Mensuration (III) · Book 3B, Chapter 7</title>
<style>${style}</style>
</head>
<body>
<div id="app"></div><dialog id="dialog" class="modal" aria-labelledby="dialogtitle"></dialog>
<input id="importfile" hidden type="file" accept=".json,application/json">
<input id="progress-file" hidden type="file" accept=".json,application/json">
<div id="worksheet"></div><noscript>This workbook needs JavaScript enabled.</noscript>
<script src="data:text/javascript;charset=utf-8;base64,${payload}"></script>
</body></html>`;
await Promise.all(['public','server','local'].map(dir=>mkdir(dir,{recursive:true})));
await Promise.all([
  writeFile('public/index.html',html.replace('<html lang="en">','<html lang="en" data-connected>')),
  writeFile('public/mensuration-iii.html',html),
  writeFile('server/catalog.json',catalog+'\n'),
  writeFile('local/catalog.json',catalog+'\n'),
  writeFile('local/mensuration-iii.html',html),
  ...['teacher','login'].flatMap(page=>['html','js','css'].map(async ext=>writeFile('local/'+page+'.'+ext,await readFile('public/'+page+'.'+ext)))),
]);
