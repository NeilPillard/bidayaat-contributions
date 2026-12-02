// Company news and candle inspection share the same saved update, not rerolled copy.
export function companyMarketNews(state,symbol='all'){
 const updates=[...state.news];
 for(const company of state.companies){
  if(symbol!=='all'&&company.symbol!==symbol)continue;
  for(const bar of company.candles){
   if(!bar.move)continue;
   updates.push({id:`candle-${company.symbol}-${bar.move.tick}`,symbol:company.symbol,company:company.name,
    time:bar.move.time??state.lastTickAt-(state.tick-bar.move.tick)*1000,headline:bar.move.title,body:bar.move.detail,candle:true});
  }
 }
 const seen=new Set();
 return updates.filter(n=>symbol==='all'||n.symbol===symbol).sort((a,b)=>b.time-a.time||Number(!!b.candle)-Number(!!a.candle)).filter(n=>{const key=n.id;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,symbol==='all'?200:240);
}
