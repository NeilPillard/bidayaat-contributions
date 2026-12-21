import {openMarketDatabase,readMarketSnapshot,encodeMarket,decodeMarket} from './market-storage.js';
import {createMarket,upgradeMarketCompanies,migrateMarketToQar,MARKET_START_CASH} from './market-engine.js';
export const CASE_REWARD=50000; // QAR cents
export function rewardClaimId(caseSlug,round){return `${caseSlug}:round:${round}`;}
export function completionClaimId(caseSlug,round,previouslyCompleted=false){
 return previouslyCompleted&&round===0?null:rewardClaimId(caseSlug,round);
}
export async function currentRewardRound(userId){
 const raw=await readMarketSnapshot(`bidayaat-market-v3-qar-${userId}`);
 const round=decodeMarket(raw)?.rewardRound;
 return Number.isSafeInteger(round)&&round>=0?round:0;
}
export function grantCaseRewards(current,savedLedger,caseIds,now=Date.now()){
 const ledger={...current.caseRewards,...savedLedger},market=structuredClone(current);
 let amount=0;
 for(const id of new Set(caseIds.filter(id=>typeof id==='string'&&id.length>0))){
  if(Object.hasOwn(ledger,id))continue;
  Object.defineProperty(ledger,id,{value:{amount:CASE_REWARD,time:now},enumerable:true,writable:true,configurable:true});amount+=CASE_REWARD;
 }
 market.cash+=amount;market.startingCash=(market.startingCash||MARKET_START_CASH)+amount;
 market.caseRewards=ledger;market.learningCredits=(market.learningCredits||0)+amount;
 if(amount)market.revision++;
 return {market,ledger,amount};
}
export function restoreLearningCredits(saved,current){
 const restored=structuredClone(saved);let amount=0;
 for(const [id,reward] of Object.entries(current.caseRewards||{}))if(!Object.hasOwn(restored.caseRewards||{},id))amount+=reward.amount;
 restored.caseRewards={...saved.caseRewards,...current.caseRewards};
 restored.cash+=amount;restored.startingCash=(restored.startingCash||MARKET_START_CASH)+amount;
 restored.learningCredits=(restored.learningCredits||0)+amount;
 return restored;
}
export async function syncLearningRewards(userId,caseIds){
 if(!userId||userId==='guest'||!caseIds.length)return 0;
 const key=`bidayaat-market-v3-qar-${userId}`,ledgerKey=key+'-learning-rewards';
 const operation=async()=>{
  const db=await openMarketDatabase();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots');
   const marketRequest=store.get(key),ledgerRequest=store.get(ledgerKey);let reads=0,amount=0;
   const apply=()=>{if(++reads!==2)return;try{
    const current=upgradeMarketCompanies(decodeMarket(marketRequest.result??localStorage.getItem(key)))||upgradeMarketCompanies(migrateMarketToQar(JSON.parse(localStorage.getItem(`bidayaat-market-v2-${userId}`)||'null')))||createMarket();
    const result=grantCaseRewards(current,ledgerRequest.result||{},caseIds);amount=result.amount;
    store.put(encodeMarket(result.market),key);store.put(result.ledger,ledgerKey);
   }catch(error){tx.abort();reject(error);}};
   marketRequest.onsuccess=apply;ledgerRequest.onsuccess=apply;
   tx.oncomplete=()=>{localStorage.removeItem(key);resolve(amount);};
   tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Learning reward save was interrupted.'));
  });
 };
 return globalThis.navigator?.locks?globalThis.navigator.locks.request(key,operation):operation();
}
