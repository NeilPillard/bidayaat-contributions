import {MARKET_HISTORY} from './market-engine.js';

export async function marketRequest(token,command){
 const send=()=>fetch('/api/market/',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(command),signal:AbortSignal.timeout(10000)});
 let response;
 try{response=await send();}
 catch(error){
  if(command.action==='read')throw error;
  response=await send(); // Reuse the request ID after an uncertain network outcome.
 }
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Market unavailable.');
 return result;
}

export function mergeQuotes(previous,{market,delta}){
 for(const company of market.companies){
  if(delta){
   const old=previous.companies.find(c=>c.symbol===company.symbol);
   company.candles=old.candles.concat(company.candles).slice(-MARKET_HISTORY);
  }
  company.history=company.candles.map(c=>c.close);
 }
 return market;
}
