import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=file=>readFileSync(new URL('../app/'+file,import.meta.url),'utf8');
const shell=css('shell.css');
const brand=css('globals.css').match(/--brand-green:(#[a-f0-9]+)/i)[1];
function luminance(hex){
 const digits=hex.slice(1);
 const full=digits.length===3?[...digits].map(x=>x+x).join(''):digits;
 return full.match(/../g).reduce((total,pair,i)=>{
  const x=parseInt(pair,16)/255;
  return total+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 },0);
}
for(const theme of ['light','dark']){
 const block=shell.split(theme==='dark'?'html[data-theme=dark] {':':root {')[1].split('}')[0];
 const tokens=Object.fromEntries([...block.matchAll(/--([a-z-]+):(#[a-f0-9]+)/gi)].map(m=>[m[1],m[2]]));
 tokens.brand=brand;
 if(theme==='dark')tokens.leaf=brand;
 test(theme+' shell text, primary actions and input boundaries meet contrast targets',()=>{
  function check(a,b,min){
   const [low,high]=[tokens[a],tokens[b]].map(luminance).sort((x,y)=>x-y);
   const ratio=(high+.05)/(low+.05);
   assert.ok(ratio>=min,a+' on '+b+' measured '+ratio);
  }
  check('on-action','brand',4.5);
  for(const bg of ['page','surface','surface-subtle']){
   for(const text of ['ink','muted','leaf'])check(text,bg,4.5);
   check('field-line',bg,3);
  }
 });
}
