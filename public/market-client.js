import {MARKET_HISTORY} from './market-engine.js';

export async function marketRequest(token,command){
 // Preserve the exact request, including its id, across an interrupted response.
 const body=JSON.stringify(command);
 const attempts=command.action==='read'||!command.id?1:2;
 for(let attempt=0;attempt<attempts;attempt++){
  let response,result;
  try{
   response=await fetch('/api/market/',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body,signal:AbortSignal.timeout(10000)});
   if(response.status>=500)throw Error();
   result=await response.json();
   if(!result||/failed to fetch|fetch failed|networkerror|load failed/i.test(result.error||''))throw Error();
   if(response.ok&&command.action!=='reward'){
    if(!Array.isArray(result.market?.companies)||!result.market.companies.length)throw Error();
    if(command.action==='trade'&&!result.trade)throw Error();
   }
  }catch{
   if(attempt+1<attempts)continue;
   const error=Error(command.action==='trade'
    ?'Couldn’t confirm the trade. Check Orders after reconnecting before trying again.'
    :'Can’t reach the market. Check your connection and try again.');
   error.connectionLost=true;
   throw error;
  }
  if(!response.ok)throw Error(result.error||'Market unavailable. Please try again.');
  return result;
 }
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
