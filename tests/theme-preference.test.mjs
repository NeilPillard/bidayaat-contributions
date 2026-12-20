import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/theme.js',import.meta.url),'utf8');
test('device preference, explicit selection, reload, reset and cross-tab change',()=>{
 let saved=null;
 function page(){
  const root={dataset:{},style:{}},events={},device={matches:true,addEventListener:(k,f)=>events[k]=f};
  const window={addEventListener:device.addEventListener};
  const document={...window,documentElement:root,querySelectorAll:()=>[]};
  vm.runInNewContext(source,{document,window,matchMedia:()=>device,MutationObserver:class{observe(){}},
   localStorage:{getItem:()=>saved,setItem:(_,v)=>saved=v,removeItem:()=>saved=null}});
  return {events,device,theme:()=>root.dataset.theme,click:s=>events.click({target:{closest:k=>s===k}})};
 }
 const a=page();assert.equal(a.theme(),'dark');a.click('[data-theme-toggle]');
 assert.equal(page().theme(),'light');a.events.change();assert.equal(a.theme(),'light');
 a.click('[data-use-system]');assert.equal(a.theme(),'dark');
 a.device.matches=false;a.events.change();assert.equal(a.theme(),'light');
 a.events.storage({key:'bidayaat-appearance-v2',newValue:'dark'});assert.equal(a.theme(),'dark');
});
