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
export async function updateMarketSnapshot(key,backupKey,update){
 const db=await openMarketDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots');
  const market=store.get(key),backup=store.get(backupKey);
  let result,error,reads=0;
  function apply(){
   if(++reads!==2)return;
   try{
    const savedBackup=backup.result??localStorage.getItem(backupKey);
    const next=update(market.result??localStorage.getItem(key),savedBackup);
    if(!next)return;
    store.put(encodeMarket(next.market),key);
    if(next.backup===null)store.delete(backupKey);
    else if(next.backup)store.put(encodeMarket(next.backup),backupKey);
    else if(backup.result===undefined&&savedBackup)store.put(savedBackup,backupKey);
    result={market:next.market,hasBackup:next.backup===undefined?Boolean(savedBackup):Boolean(next.backup)};
   }catch(failure){error=failure;tx.abort();}
  }
  market.onsuccess=apply;backup.onsuccess=apply;
  tx.oncomplete=()=>{
   if(result){localStorage.removeItem(key);localStorage.removeItem(backupKey);}
   resolve(result);
  };
  tx.onabort=()=>reject(error||tx.error||new Error('Market save was interrupted.'));
 });
}
