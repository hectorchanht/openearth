#!/usr/bin/env node
/* Mutation check: breaks one thing at a time in a throwaway copy of this repo and expects `node test.js` to go red.
 * Usage: node tools/mutation-check.js   (exit 1 when a mutant survives, no longer applies, or the control is red)
 * Add a line to M for each new area a test covers: [name, file, source => broken source]. See tools/README.md. */
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');const W=path.join(__dirname,'..');
const M=[['control','index.html',s=>s],
['theme default light','index.html',s=>s.replace('{t="dark";}var r','{t="light";}var r')],
['theme bar colour','index.html',s=>s.replace('colors:{"dark":"#0a0a0b","light":"#f6f1e6"}','colors:{"dark":"#0a0a0b","light":"#ffffff"}')],
['toggle attr gone','index.html',s=>s.replace(' data-theme-toggle aria',' aria')],
['light token gone','index.html',s=>s.replace('--ink-blue:#456b7b;','')],
['dark text token bad','index.html',s=>s.replace('--muted:#a8a29b','--muted:#4a4a4a')],
['dark pin label bad','index.html',s=>s.replace('--text2:#e8e2d9','--text2:#4a4a4a')],
['undefined token','index.html',s=>s.replace('color:var(--text)','color:var(--txt)')],
['lang defer','index.html',s=>s.replace('dawn-lang.js" data','dawn-lang.js" defer data')],
['lang code zh-Hant','index.html',s=>s.replace('data-langs="en,zh"','data-langs="en,zh-Hant"')],
['lang click sel','index.html',s=>s.replace('data-click="#b-{lang}"','data-click="#lang-{lang}"')],
['html lang not set','index.html',s=>s.replace("document.documentElement.lang=l==='zh'?'zh-Hant':'en';",'')],
['offline tag not deferred','index.html',s=>s.replace('dawn-offline.js" defer','dawn-offline.js"')],
['sw misses hall','sw.js',s=>s.replace('  "/halls/south-east-asia.js",\n','')],
['sw misses lang','sw.js',s=>s.replace('  "https://dawnstudio.app/lib/dawn-lang/v1/dawn-lang.js",\n','')],
['sw stale file','sw.js',s=>s.replace('"/hall.js"','"/hall.js","/gone.js"')],
['sw import first','sw.js',s=>{const i=s.indexOf('importScripts');return s.slice(i)+s.slice(0,i)}],
['offline off','dawn-publish.json',s=>s.replace('"offline": true','"offline": false')],
['sw unpublished','_routes.json',s=>s.replace(/,\s*"\/sw\.js"/,'')]];
const box=fs.mkdtempSync(path.join(os.tmpdir(),'oe-mut-'));let i=0;const res=[];
function next(){const k=i++;if(k>=M.length)return Promise.resolve();const [n,f,fn]=M[k],d=path.join(box,String(k));
 fs.cpSync(W,d,{recursive:true,filter:s=>!s.includes('/.planning')});
 const a=fs.readFileSync(path.join(d,f),'utf8'),b=fn(a);if(k&&a===b){res.push([n,'NO-OP']);return next();}
 fs.writeFileSync(path.join(d,f),b);
 return new Promise(r=>{const p=spawn(process.execPath,['test.js'],{cwd:d});let e='';p.stderr.on('data',x=>e+=x);p.on('close',c=>{res.push([n,c?'red':'GREEN',(e.match(/^FAIL .*/m)||[''])[0].slice(0,90)]);r(next())})})}
Promise.all([1,2,3,4].map(next)).then(()=>{
 res.forEach(r=>console.log(r.join(' | ')));fs.rmSync(box,{recursive:true});
 const bad=res.filter(r=>r[1]!==(r[0]==='control'?'GREEN':'red'));
 console.log(bad.length?'FAILED: '+bad.map(r=>r[0]).join(', '):'ok: '+(res.length-1)+' mutants caught, control green');process.exit(bad.length?1:0)});
