import {marketCompanies} from '../public/market-engine.js';
export const scenarios={
 auto:['Automatic','Demand shifts as the cycle changes.'],
 rally:['Growth','New orders raise expected sales.'],
 selloff:['Crash','A liquidity shock forces broad selling.'],
 rates:['Rising rates','Higher borrowing costs put pressure on future profits.'],
 oil:['Oil shock','A supply cut helps producers but raises costs for fuel users.'],
 news:['Unexpected news','A product recall reduces projected sales at one company.'],
 balanced:['Balanced','Stable demand limits broad changes.'],
 volatile:['High volatility','An uncertain outlook increases price swings.']
};
export function scenarioMarket(symbols,rate,now){
 const companies=marketCompanies.filter(c=>symbols.includes(c.symbol)).map(({symbol,name,sector,price})=>({symbol,name,sector,price,referencePrice:price,history:[price],bid:Math.floor(price*.999),ask:Math.ceil(price*1.001)}));
 return {companies,lastTickAt:now,tick:0,index:10000,regime:0,interestRatePercent:rate,events:[]};
}
export const value=(m,p)=>Object.entries(p.holdings).reduce((v,[s,h])=>v+h.quantity*m.companies.find(c=>c.symbol===s).price,p.cash);
export function measure(m,p){
 const v=value(m,p);
 p.peak=Math.max(p.peak||p.startingCash,v);
 p.drawdown=Math.max(p.drawdown||0,1-v/p.peak);
}
export function advanceScenario(g,now){
 const m=g.market,limit=Math.floor((Math.min(now,g.endAt,g.pausedAt??Infinity)-g.startedAt-(g.pausedMs||0))/1000);
 while(m.tick<limit){
  const tick=++m.tick;
  const surprise=tick===g.newsTick;
  const mode=surprise?'news':g.conditionMode==='auto'?['rally','rates','news','selloff','oil'][Math.floor(tick/45)%5]:g.conditionMode;
  const event=surprise||tick===15||tick%60===0;
  if(event&&mode==='rates')m.interestRatePercent=Math.min(20,m.interestRatePercent+1);
  const impacts=[];
  m.regime=({rally:1,selloff:2,volatile:3})[mode]||0;
  m.companies.forEach((c,i)=>{
   const x=Math.imul(tick+1,2654435761)^Math.imul(i+1,2246822519);
   const noise=((Math.imul(x^(x>>>16),1597334677)>>>0)/4294967296-.5)*.006*g.volatility;
   const shock=({rally:.025,selloff:-.055,rates:-.018,oil:c.sector==='Energy'?.05:-.016,news:i===Math.floor(tick/60)%m.companies.length?-.06:0,balanced:.003,volatile:tick%120?.04:-.04})[mode];
   const drift=(mode==='rally'?.0004:mode==='selloff'?-.0004:0)-(m.interestRatePercent-4)*.000035;
   const old=c.price;
   c.price=Math.max(100,Math.round(old*(1+(event?shock:noise+drift))));
   if(event&&shock)impacts.push({symbol:c.symbol,before:old,after:c.price});
   c.bid=Math.floor(c.price*.999);c.ask=Math.ceil(c.price*1.001);
   c.history.push(c.price);if(c.history.length>40)c.history.shift();
  });
  if(event)m.events.unshift({tick,title:scenarios[mode][0],body:scenarios[mode][1],impacts});
  m.index=Math.round(m.companies.reduce((n,c)=>n+c.price/c.referencePrice,0)*10000/m.companies.length);
  m.lastTickAt+=1000;
  for(const p of Object.values(g.portfolios))measure(m,p);
 }
}
export function reflection(m,p){
 const positions=m.companies.filter(c=>p.holdings[c.symbol]?.quantity);
 const ranked=m.companies.filter(c=>Object.hasOwn(p.realizedBy||{},c.symbol)||p.holdings[c.symbol]?.quantity).map(c=>{
  const h=p.holdings[c.symbol];
  return {symbol:c.symbol,pnl:(p.realizedBy?.[c.symbol]||0)+(h?h.quantity*c.price-h.cost:0)};
 }).sort((a,b)=>b.pnl-a.pnl);
 const weights=new Map();
 let invested=0;
 for(const c of positions){
  const amount=p.holdings[c.symbol].quantity*c.price;
  invested+=amount;
  weights.set(c.sector,(weights.get(c.sector)||0)+amount);
 }
 const sectors=weights.size;
 const largest=[...weights].sort((a,b)=>b[1]-a[1])[0];
 const concentration=largest?100*largest[1]/invested:0;
 const effectiveSectors=invested?1/[...weights.values()].reduce((sum,w)=>sum+(w/invested)**2,0):0;
 const benchmarkPct=((m.index??10000)/10000-1)*100;
 return {value:value(m,p),returnPct:100*(value(m,p)/p.startingCash-1),best:ranked[0],worst:ranked.length>1?ranked.at(-1):null,benchmarkPct,largestSector:largest?.[0],concentration,effectiveSectors,sectors,drawdown:100*(p.drawdown||0),
 takeaway:!ranked.length?'You stayed in cash. Compare your return with the index.':positions.length===0?'You ended in cash. Compare your exit prices with the closing prices.':sectors===1?'Your holdings depended on one sector. Compare a second sector next time.':concentration>75?'More than three quarters of your invested money was in one sector. Compare the sizes of your positions.':p.drawdown>.05?'Review which holding drove your largest decline.':'Compare how your sectors responded to the same event.'};
}
