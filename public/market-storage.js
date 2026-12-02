// Intern repeated candle story text so detailed histories fit browser storage.
// This changes only the saved representation, never balances or history values.
export function encodeMarket(state){
 const texts=[],index=new Map();
 function pack(value){
  if(typeof value==='string'){if(!index.has(value)){index.set(value,texts.length);texts.push(value);}return ['~',index.get(value)];}
  if(Array.isArray(value))return value.map(pack);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,pack(v)]));
  return value;
 }
 const compact={...state,companies:state.companies.map(c=>({...c,candles:c.candles.map(b=>b.move?{...b,move:pack(b.move)}:b)}))};
 return JSON.stringify({format:'bidayaat-market-compact-v1',texts,state:compact});
}
export function decodeMarket(raw){
 const saved=JSON.parse(raw||'null');
 if(saved?.format!=='bidayaat-market-compact-v1')return saved;
 const unpack=value=>{
  if(Array.isArray(value)){if(value.length===2&&value[0]==='~'){if(typeof saved.texts[value[1]]!=='string')throw new Error('Invalid market text reference.');return saved.texts[value[1]];}return value.map(unpack);}
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,unpack(v)]));
  return value;
 };
 return {...saved.state,companies:saved.state.companies.map(c=>({...c,candles:c.candles.map(b=>b.move?{...b,move:unpack(b.move)}:b)}))};
}

let database;
export function openMarketDatabase(){
 if(!database)database=new Promise((resolve,reject)=>{
  const request=indexedDB.open('bidayaat-practice-market',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('snapshots');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 return database;
}
export async function readMarketSnapshot(key){
 const db=await openMarketDatabase();
 return new Promise((resolve,reject)=>{const request=db.transaction('snapshots').objectStore('snapshots').get(key);request.onsuccess=()=>resolve(request.result??localStorage.getItem(key));request.onerror=()=>reject(request.error);});
}
export async function writeMarketSnapshot(key,state){
 const encoded=encodeMarket(state),db=await openMarketDatabase();
 await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(encoded,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Market save was interrupted.'));});
 localStorage.removeItem(key);
}
export async function removeMarketSnapshot(key){
 const db=await openMarketDatabase();
 await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
 localStorage.removeItem(key);
}
