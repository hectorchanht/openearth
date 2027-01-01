#!/usr/bin/env node
/* Runs the real dawn-lang.js, this page's hall script and its analytics in page order on the fake DOM; sends nothing.
 * Prints, per visitor, the language shown, the URL, the saved choice and the language each analytics event carries.
 * Usage: node tools/lang-sim.js <path-to-dawn-lang.js>   See tools/README.md. */
'use strict';
const fs=require('fs'),vm=require('vm');const T=require('../test-helpers.js');
const LANG=fs.readFileSync(process.argv[2]||usage(),'utf8');
function usage(){console.error('usage: node tools/lang-sim.js <path-to-dawn-lang.js>');process.exit(2);}
function run(search,stored){
  const src=T.inlineScripts, lang=LANG;
  const obs=[],dl=[],store=stored?{'dawn-lang':stored}:{},sent=[];
  const ids={};const doc=T.makeDoc();let L='en';
  const html={get lang(){return L},set lang(v){L=v;pend=true}};let pend=false;
  ['hallCards','hallMap','hallSwitch','b-en','b-zh'].forEach(i=>{ids[i]=doc.createElement('div');ids[i].id=i;ids[i].click=function(){this.onclick()}});
  Object.assign(doc,{readyState:'loading',documentElement:html,currentScript:{src:'',hasAttribute:k=>k!=='data-json',getAttribute:k=>({'data-langs':'en,zh','data-click':'#b-{lang}'})[k]||null},
   querySelector:s=>ids[s.slice(1)]||null,querySelectorAll:()=>[],getElementById:i=>ids[i]||null,addEventListener:(t,f)=>{if(t==='DOMContentLoaded')dl.push(f)}});
  const loc=new URL('https://openearth.dawnstudio.app/'+search);
  const ctx={document:doc,location:loc,URL,URLSearchParams,console,Blob:class{constructor(p){sent.push(...JSON.parse(p[0]).batch)}},
   history:{state:null,replaceState(a,b,u){loc.href=new URL(u,loc).href}},matchMedia:()=>({matches:false}),innerWidth:400,
   navigator:{sendBeacon:()=>true},localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
   setInterval:()=>0,clearInterval(){},addEventListener(){},MutationObserver:class{constructor(f){this.f=f}observe(t,o){if(o.attributeFilter&&o.attributeFilter[0]==='lang')obs.push(this.f)}}};
  ctx.window=ctx;vm.createContext(ctx);const go=s=>vm.runInContext(s,ctx);const tick=()=>{if(pend){pend=false;obs.forEach(f=>f([]))}};
  go(lang);doc.currentScript=null;
  [...T.html.matchAll(/<script src="(\/hall[^"]*)"/g)].forEach(m=>go(T.read(m[1].slice(1))));
  go(src.find(s=>/function hallRender/.test(s)));tick();
  go(src.find(s=>/Dawn Game Analytics/.test(s)));tick();
  dl.forEach(f=>f());tick();ctx.DA.flush();
  const out={search,stored,shown:L,url:loc.pathname+loc.search,saved:store['dawn-lang'],events:sent.map(e=>e.event+':'+e.properties.lang)};
  ids['b-en'].click();tick();out.afterEN=[L,loc.search,store['dawn-lang']];return out;
}
for(const a of [['',null],['','zh'],['?lang=zh',null],['?lang=en','zh'],['?lang=zh-Hans&card=japan',null],['?card=japan','zh']])console.log(JSON.stringify(run(...a)));
