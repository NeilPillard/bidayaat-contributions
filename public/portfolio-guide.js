// Values are integer hundredths of a QAR, including the cost of open lots.
export function breakdown(state){
 const positions=state.companies.flatMap(c=>{
  const holding=state.holdings[c.symbol];
  if(!holding?.quantity)return [];
  const amount=c.price*holding.quantity;
  return [{symbol:c.symbol,amount,gain:amount-holding.cost}];
 }).sort((a,b)=>b.amount-a.amount);
 const total=positions.reduce((n,p)=>n+p.amount,state.cash);
 const weights=[...positions,{symbol:'Cash',amount:state.cash}].map(p=>({...p,pct:total?p.amount*100/total:0}));
 return {weights,open:positions.reduce((n,p)=>n+p.gain,0),realized:state.realized,total};
}

// Attribute today's open P&L to the remaining shares, not to closed lots.
export function portfolioLesson(state){
 const {total,weights}=breakdown(state);
 const positions=weights.filter(p=>p.symbol!=='Cash');
 const sectors=new Map();
 for(const p of positions){
  const sector=state.companies.find(c=>c.symbol===p.symbol).sector;
  sectors.set(sector,(sectors.get(sector)||0)+p.amount);
 }
 const leading=[...sectors].sort((a,b)=>b[1]-a[1])[0];
 const invested=total-state.cash;
 return {
  invested,sector:leading?.[0],sectorShare:invested?leading[1]*100/invested:0,
  driver:positions.sort((a,b)=>Math.abs(b.gain)-Math.abs(a.gain))[0],
  cashPct:total?state.cash*100/total:0
 };
}
export function orderImpact(projected,symbol){
 const company=projected.companies.find(c=>c.symbol===symbol);
 const count=projected.holdings[symbol]?.quantity||0;
 const total=breakdown(projected).total;
 return {cash:projected.cash,count,pct:total?100*count*company.price/total:0,spread:company.ask-company.bid};
}
