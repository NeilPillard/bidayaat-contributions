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
