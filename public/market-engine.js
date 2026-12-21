import {describeTapeMove} from './market-tape.js';
import {ensureStoryState,storyRandom,chooseStoryCompany,createMarketStory} from './market-stories.js';
import {ensureFutureEvents} from './market-future.js';
import {usdCentsToQarCents} from './currency.js';
import {marketReference} from './market-reference.js';
export const MARKET_INTERVAL = 1000;
export const MARKET_START_CASH = 1_000_000;
export const MARKET_HISTORY = 180;
export {marketReference};
const profiles = [
 ['MVID','Mvidia','NVIDIA','NVDA','AI chips',48,.005,1.5,'Designs AI accelerators and sells data-center networking.', 'AI accelerator orders beat its fictional forecast|Cloud customer expands its training cluster|New chip clears performance testing', 'Export restrictions delay fictional deliveries|A key customer postpones its AI buildout|Rival hardware pressures accelerator pricing'],
 ['PEAR','Pear','Apple','AAPL','Devices',32,.0024,1,'Sells premium phones, wearables, and a services ecosystem.', 'Premium phone demand beats the fictional plan|Services subscriptions rise|Supply constraints ease ahead of a launch', 'Phone demand disappoints|Component costs compress device margins|A regulator challenges its app-store rules'],
 ['MACR','Macrosoft','Microsoft','MSFT','Cloud',35,.0026,1.1,'Sells enterprise software, cloud computing, and AI subscriptions.', 'Cloud bookings beat the fictional forecast|Enterprise customers expand AI subscriptions|Security tools win a large contract', 'Cloud growth misses the fictional forecast|AI infrastructure spending rises faster than sales|An outage triggers service credits'],
 ['SHAM','Shamazon','Amazon','AMZN','Commerce',42,.003,1.15,'Runs online shopping, logistics, and cloud services.', 'Cloud customers expand their spending|Delivery costs fall|Holiday orders beat the fictional plan', 'Warehouse spending squeezes margins|Cloud customers optimize their bills|A delivery bottleneck delays orders'],
 ['GOGL','Goggle','Alphabet','GOOGL','Advertising',26,.0032,1.15,'Sells search advertising, video ads, and cloud services.', 'Search advertising demand improves|Video ad revenue beats the fictional plan|Cloud bookings accelerate', 'AI answers reduce paid-search clicks|Ad budgets soften|A competition ruling raises business costs'],
 ['MEHT','Mehta','Meta','META','Advertising',28,.0038,1.25,'Runs social platforms funded by advertising and invests in AI.', 'Ad targeting improves conversion|Short-video monetization rises|Engagement beats the fictional plan', 'Privacy changes reduce ad performance|AI spending exceeds the fictional budget|Advertisers cut campaign budgets'],
 ['TESL','Teslol','Tesla','TSLA','EVs',95,.006,1.6,'Builds electric vehicles, batteries, and energy-storage systems.', 'Energy-storage orders beat the fictional plan|Vehicle production costs fall|A new model attracts strong reservations', 'Vehicle deliveries miss the fictional plan|Price cuts compress margins|A vehicle recall increases service costs'],
 ['AYMD','AyyMD','AMD','AMD','AI chips',55,.0055,1.45,'Designs processors and AI chips while using external foundries.', 'Server-chip share improves|An AI accelerator wins a cloud deployment|New processors pass customer tests', 'A large AI order slips|Chip pricing becomes more competitive|Foundry capacity constrains deliveries'],
 ['FLIX','Netflicks','Netflix','NFLX','Streaming',34,.0038,1.05,'Sells streaming subscriptions and an advertising-supported plan.', 'Subscriber additions beat the fictional plan|Ad-tier demand improves|A new series lifts engagement', 'Subscriber growth misses the fictional plan|Content spending rises|Churn increases after a price change'],
 ['TEAS','TeaSMC','TSMC','TSM','AI chips',29,.0036,1.25,'Manufactures advanced chips for external designers.', 'Advanced-node orders exceed the fictional plan|Factory yields improve|A key customer adds capacity reservations', 'A factory disruption cuts output|A customer reduces capacity orders|New equipment installation is delayed'],
 ["JPMO","J.P. Moregain","JPMorgan Chase","JPM","Banking",14,0.0024,0.9,"Provides banking, lending, and wealth services.","Loan demand improves|Credit losses fall|Deposits grow","Borrower defaults rise|Funding costs increase|Loan growth slows",950],
 ["EXXO","ExxtraMobil","ExxonMobil","XOM","Energy",17,0.0034,1.1,"Produces energy and operates refining plants.","Refining margins improve|New production starts|Energy demand strengthens","Oil prices weaken|A refinery needs repairs|Drilling costs rise",420],
 ["COLA","Coca-Coola","Coca-Cola","KO","Consumer staples",25,0.0018,0.65,"Sells beverages through a global bottling network.","Beverage volumes improve|Packaging costs fall|New distribution wins customers","Sugar prices rise|Currency changes squeeze margins|Bottling disruption limits supply",240],
 ["VEEZ","Veeza","Visa","V","Payments",30,0.0024,0.95,"Processes payments between merchants and banks.","Travel spending lifts payments|Merchant transactions rise|A new bank joins its network","Cross-border spending slows|Processing fees face pressure|An outage interrupts payments",1180],
 ["WALL","Wallmart","Walmart","WMT","Retail",33,0.0022,0.75,"Operates large stores and an online grocery business.","Grocery traffic grows|Inventory costs improve|Online orders beat the plan","Discounts squeeze margins|Freight costs rise|Inventory builds up",410],
 ["SAMS","Samsing","Samsung","005930","Devices",20,0.0036,1.1,"Builds phones, memory chips, and consumer appliances.","Memory-chip pricing improves|Phone orders rise|A display contract expands","Memory inventory builds|Phone competition intensifies|Factory upgrades cost more",210],
 ["SPOT","Spotifly","Spotify","SPOT","Streaming",40,0.0045,1.2,"Sells music subscriptions and audio advertising.","Paid memberships grow|Advertising improves|Licensing costs ease","Subscribers cancel plans|Royalty costs increase|Ad spending slows",1850],
 ["UBRR","Ubruh","Uber","UBER","Transport",28,0.004,1.25,"Connects riders, drivers, restaurants, and couriers.","Ride bookings grow|Delivery demand strengthens|Driver availability improves","Insurance costs increase|A city tightens ride rules|Promotional spending rises",310],
 ["DIZY","Dizney","Disney","DIS","Entertainment",23,0.0031,1.05,"Operates theme parks, films, and streaming services.","Theme park bookings rise|A new film performs well|Streaming cancellations fall","Park attendance slows|A film misses its budget|Streaming costs climb",430],
 ["ADOH","Adoughbe","Adobe","ADBE","Software",27,0.0033,1.1,"Sells creative software and business document subscriptions.","Creative subscriptions grow|Document tools win contracts|New features improve retention","Customers cut software seats|Competition pressures renewals|AI feature costs rise",1250],
];
export const marketCompanies = profiles.map(([symbol,name,inspiration,referenceSymbol,sector,pe,volatility,beta,about,good,bad,startingQar])=>{
 const reference=marketReference.quotes.find(q=>q.symbol===referenceSymbol);
 const price=reference?usdCentsToQarCents(Math.round(reference.price*100)):Math.round(startingQar*100);
 return {symbol,name,inspiration,referenceSymbol,referenceAt:reference?.timestamp||'Simulation baseline',referenceKind:reference?'snapshot':'model',referencePrice:price,price,sector,eps:Math.round(price/pe),volatility,beta,about,good:good.split('|'),bad:bad.split('|')};
});
const regimes=[{name:'Two-way trade',drift:0,vol:1},{name:'Risk-on rally',drift:.0008,vol:1.1},{name:'Risk-off selling',drift:-.0009,vol:1.35},{name:'Volatility spike',drift:0,vol:2.1}];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
function makeNews(company,tick,now,random,state){
 const story=createMarketStory(state,company);
 const surprise=storyRandom(state)<.24?-1:1;
 const pressure=(story.positive?1:-1)*surprise*(.012+storyRandom(state)*.05);
 return {id:`live-${tick}-${story.storySequence}-${company.symbol}`,symbol:company.symbol,company:company.name,time:now,headline:story.headline,
 body:story.explanation+' '+(surprise<0?'The first price reaction goes against the headline because traders expected a different result.':'The first price reaction follows this news. Later news and trading can change its direction.'),pressure:pressure/(company.price/company.referencePrice>2?2.5:1),stage:story.stage};
}
function quoteStats(company,random) {
 const spread=Math.max(1,Math.round(company.price*(.0003+company.volatility*.09)*(1+random())));
 company.bid=Math.max(1,company.price-spread);
 company.ask=company.price+spread;
 company.high=Math.max(company.high,company.price);
 company.low=Math.min(company.low,company.price);
 company.lastVolume=Math.round(2000+random()*120000*(1+Math.abs(company.price/company.previous-1)*100));
 company.volume+=company.lastVolume;
}
export function createMarket(now=Date.now(),random=Math.random) {
 const companies=marketCompanies.map(profile=>{
  // Generate a preceding fictional session, anchored to the researched snapshot.
  const history=[profile.price];
  for(let i=0;i<89;i++) history.push(Math.max(100,Math.round(history.at(-1)*(1+(random()-.5)*profile.volatility*2))));
  const factor=profile.price/history.at(-1);
  const normalized=history.map(price=>Math.round(price*factor));
  const company={...profile,price:profile.price,previous:profile.price,open:profile.price,high:Math.max(...normalized),low:Math.min(...normalized),history:normalized,pressure:0,pressureTicks:0,momentum:0,volume:0,lastVolume:0,
   candles:normalized.map((close,i)=>({open:normalized[Math.max(0,i-1)],close,high:Math.max(normalized[Math.max(0,i-1)],close),low:Math.min(normalized[Math.max(0,i-1)],close),volume:10000})),sessionOpen:profile.price};
  quoteStats(company,random);return company;
 });
 const narrative={lastTickAt:now,tick:0,companies};ensureStoryState(narrative);narrative.storyState.rng=(Math.floor(random()*4294967295)^(now>>>0)^0x9e3779b9)>>>0||123456789;
 const news=[companies[0],companies[2],companies[6]].map((company,i)=>{const event=makeNews(company,-i-1,now-i*MARKET_INTERVAL,random,narrative);company.pressure=event.pressure;company.pressureSource={headline:event.headline,body:event.body};company.pressureTicks=18;return event;});
 return ensureFutureEvents({storyState:narrative.storyState,version:3,currency:'QAR',conditionMode:'auto',interestRatePercent:4,startingCash:MARKET_START_CASH,rewardRound:0,revision:0,tick:0,lastTickAt:now,cash:MARKET_START_CASH,holdings:{},realized:0,trades:[],companies,news,regime:0,index:10000,indexOpen:10000,sectorMoves:{},nextNewsTick:1});
}
export function validMarket(state) {
 return state?.version===3&&state.currency==='QAR'&&Number.isSafeInteger(state.cash)&&state.cash>=0
  &&Number.isSafeInteger(state.lastTickAt)&&Number.isSafeInteger(state.tick)
  &&Number.isFinite(state.index)&&Number.isInteger(state.regime)&&state.regime>=0&&state.regime<regimes.length
  &&Array.isArray(state.companies)&&state.companies.length===marketCompanies.length
  &&marketCompanies.every((company,i)=>state.companies[i]?.symbol===company.symbol)
  &&state.companies.every(c=>Number.isSafeInteger(c.price)&&c.price>0&&Number.isSafeInteger(c.open)&&c.open>0&&Number.isSafeInteger(c.bid)&&Number.isSafeInteger(c.ask)&&c.ask>=c.bid&&Number.isFinite(c.volume)&&Array.isArray(c.candles)&&c.candles.length>0&&c.candles.every(b=>[b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite))&&Array.isArray(c.history)&&c.history.length>0&&c.history.every(v=>Number.isSafeInteger(v)&&v>0))
  &&state.holdings&&Object.entries(state.holdings).every(([symbol,h])=>marketCompanies.some(c=>c.symbol===symbol)&&Number.isSafeInteger(h.quantity)&&h.quantity>=0&&Number.isSafeInteger(h.cost)&&h.cost>=0)
  &&Array.isArray(state.news)&&Array.isArray(state.trades)&&Number.isSafeInteger(state.realized);
}
export const marketConditions=[
 {id:'auto',label:'Automatic',description:'Conditions change naturally as the market runs.'},
 {id:'balanced',label:'Balanced market',regime:0,description:'A balanced wider market with normal volatility.'},
 {id:'rally',label:'Rising market',regime:1,description:'A positive wider trend with active trading.'},
 {id:'selloff',label:'Falling market',regime:2,description:'A negative wider trend with stronger selling pressure.'},
 {id:'volatile',label:'High volatility',regime:3,description:'Larger price swings in both directions.'},
];
export function setMarketCondition(current,mode){
 const condition=marketConditions.find(c=>c.id===mode);if(!condition)throw new Error('Choose a valid trading condition.');
 const state=structuredClone(current);state.conditionMode=mode;
 if(mode==='auto'){if(state.storyState)state.storyState.regimeUntil=state.tick;}
 else state.regime=condition.regime;
 state.revision++;return state;
}
export function resetPracticeMarket(current,now=Date.now(),random=Math.random){const fresh=createMarket(now,random);fresh.revision=(current?.revision||0)+1;fresh.rewardRound=(Number.isSafeInteger(current?.rewardRound)&&current.rewardRound>=0?current.rewardRound:0)+1;fresh.caseRewards={...current?.caseRewards};fresh.learningCredits=0;return fresh;}
export const marketRegime = state => regimes[state.regime].name;
export function advanceMarket(current,now=Date.now(),random=Math.random) {
 const elapsed=Math.floor((now-current.lastTickAt)/MARKET_INTERVAL);
 if(elapsed<=0)return current;
 const state=ensureFutureEvents(structuredClone(current)), steps=Math.min(elapsed,90);
 for(let step=0;step<steps;step++) {
  state.tick++;
  const scheduled=state.futureEvents.filter(e=>e.tick===state.tick);
  const stories=ensureStoryState(state);
  const fixed=marketConditions.find(c=>c.id===state.conditionMode&&c.id!=='auto');
  if(fixed)state.regime=fixed.regime;
  else if(!stories.regimeUntil||state.tick>=stories.regimeUntil){const choices=regimes.map((_,i)=>i).filter(i=>i!==state.regime);state.regime=choices[Math.floor(storyRandom(state)*choices.length)];stories.regimeUntil=state.tick+20+Math.floor(storyRandom(state)*66);}
  if(!stories.sectorUntil||state.tick>=stories.sectorUntil){stories.sectorTrend={};for(const c of state.companies)if(!(c.sector in stories.sectorTrend))stories.sectorTrend[c.sector]=(storyRandom(state)-.5)*.0022;stories.sectorUntil=state.tick+30+Math.floor(storyRandom(state)*76);}
  const regime=regimes[state.regime];
  const broad=(random()-.5)*.002*regime.vol+regime.drift;
  const sectorMoves={};for(const company of state.companies) if(!(company.sector in sectorMoves)) sectorMoves[company.sector]=(random()-.5)*.002*regime.vol+(stories.sectorTrend[company.sector]||0);
  const rate=(Number.isFinite(state.interestRatePercent)?state.interestRatePercent:4),ratePressure=(4-rate)*.0001;
  state.index=Math.max(100,Math.round(state.index*(1+broad+ratePressure)));
  for(const company of state.companies) {
   company.previous=company.price;
   const eventMove=company.pressureTicks>0?company.pressure/18:0;
   const jump=random()<.012?(random()-.5)*.035:0;
   company.momentum=company.momentum*.6+(random()-.5)*company.volatility*.5;
   const reversion=-Math.log(company.price/company.referencePrice)*.00045;
   const tradingNoise=(random()-.5)*company.volatility*2*regime.vol;
   const movement=clamp(broad*company.beta+sectorMoves[company.sector]+tradingNoise+company.momentum+eventMove+jump+reversion+ratePressure,-.065,.065);
   const planned=scheduled.find(e=>e.symbol===company.symbol);
   company.price=Math.max(100,Math.round(company.price*(1+movement)*(planned?1+planned.shock:1)));
   company.history=[...company.history.slice(-(MARKET_HISTORY-1)),company.price];
   company.pressureTicks=Math.max(0,company.pressureTicks-1);
   quoteStats(company,random);
   const wick=Math.round(company.price*(.0002+random()*company.volatility*.5));
   const drivers=[
    {kind:'market',value:broad*company.beta,size:Math.abs(broad*company.beta),title:regime.name,detail:'The wider market moved this company along with other stocks.'},
    {kind:'sector',value:sectorMoves[company.sector],size:Math.abs(sectorMoves[company.sector]),title:company.sector+' sector trading',detail:'Companies in the same sector faced shared buying or selling pressure.'},
    {kind:'flow',value:tradingNoise+company.momentum+jump,size:Math.abs(tradingNoise+company.momentum+jump),title:'Normal buying and selling',detail:'Simulated orders and short-term momentum moved the price. There was no single company announcement behind this part of the move.'},
    {kind:'reference',value:reversion,size:Math.abs(reversion),title:'Price moving toward its starting reference',detail:'The simulation applies a small pull toward the company’s starting reference price.'},
    {kind:'news',value:eventMove,size:Math.abs(eventMove),title:company.pressureSource?.headline||'Company news reaction',detail:company.pressureSource?.body||'Earlier company news is still influencing simulated trading.'}
   ].map(d=>({...d,value:d.value||0})).sort((a,b)=>b.size-a.size);
   const actualChange=company.price/company.previous-1;
   const aligned=drivers.filter(d=>Math.sign(d.value)===Math.sign(actualChange));
   for(const driver of drivers){if(driver.kind!=='news')Object.assign(driver,describeTapeMove(company,state.tick,driver.kind,driver.value,company.lastVolume));}
   const cause=planned?{title:planned.headline,detail:planned.explanation}:aligned[0]||drivers[0];
   const move={time:now-(steps-step-1)*MARKET_INTERVAL,storyVersion:2,title:cause.title,detail:cause.detail+' '+(actualChange<0?'Selling pressure outweighed buying, so the price fell.':actualChange>0?'Buying pressure outweighed selling, so the price rose.':'The opposing forces balanced out.'),drivers:planned?[{title:'Scheduled event effect',value:planned.shock},...drivers]:drivers,scheduled:!!planned,tick:state.tick,change:(company.price/company.previous-1)*100};
   company.candles=[...company.candles.slice(-(MARKET_HISTORY-1)),{open:company.previous,close:company.price,high:Math.max(company.previous,company.price)+wick,low:Math.max(1,Math.min(company.previous,company.price)-wick),volume:company.lastVolume,move}];
  }
  if(state.tick>=state.nextNewsTick) {
   const company=chooseStoryCompany(state),event=makeNews(company,state.tick,now-(steps-step-1)*MARKET_INTERVAL,random,state);
   state.news=[event,...state.news].slice(0,30);company.pressure=event.pressure;company.pressureSource={headline:event.headline,body:event.body};company.pressureTicks=18;
   // A competitor can respond differently to the same sector development.
   const peer=state.companies.find(c=>c.sector===company.sector&&c.symbol!==company.symbol);
   if(peer){peer.pressure=-event.pressure*.22;peer.pressureSource={headline:'Competition reacts to '+company.name,body:'News about '+company.name+' shifted expectations for its sector rival. '+event.body};peer.pressureTicks=12;}
   state.nextNewsTick=state.tick+1;
  }
  for(const event of scheduled){state.news=[{id:event.id,symbol:event.symbol,company:event.company,time:now-(steps-step-1)*MARKET_INTERVAL,headline:event.headline,body:'The scheduled learning event has happened. '+event.explanation+' Its '+Math.abs(Math.round(event.shock*100))+'% event effect was applied to the price at this moment.',pressure:0,scheduled:true},...state.news].slice(0,30);}
  ensureFutureEvents(state);
 }
 state.lastTickAt=current.lastTickAt+elapsed*MARKET_INTERVAL;state.revision++;return state;
}
export function portfolioValue(state) {
  return state.companies.reduce((total, company) => total + company.price * (state.holdings[company.symbol]?.quantity || 0), state.cash);
}

export function executeTrade(current, {symbol, side, quantity}, now = Date.now(), verifiedPrice) {
  const company = current.companies.find(item => item.symbol === symbol);
  if (!company || !['buy','sell'].includes(side)) throw new Error('Choose a company and a valid order type.');
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Enter a whole number of shares greater than zero.');
  const executionPrice = verifiedPrice ?? (side === 'buy' ? company.ask : company.bid);
  if(!Number.isSafeInteger(executionPrice)||executionPrice<=0)throw Error('Invalid price.');
  const amount = executionPrice * quantity;
  if (!Number.isSafeInteger(amount)) throw new Error('That order is too large.');
  const holding = current.holdings[symbol] || {quantity:0, cost:0};
  if (side === 'buy' && amount > current.cash) throw new Error('You do not have enough virtual cash for that order.');
  if (side === 'sell' && quantity > holding.quantity) throw new Error('You can only sell shares you already own.');
  const state = structuredClone(current);
  let realized = 0;
  if (side === 'buy') {
    state.cash -= amount;
    state.holdings[symbol] = {quantity:holding.quantity + quantity, cost:holding.cost + amount};
  } else {
    const costSold = Math.round(holding.cost * quantity / holding.quantity);
    realized = amount - costSold;
    state.realized += realized;
    state.cash += amount;
    state.holdings[symbol] = {quantity:holding.quantity - quantity, cost:holding.cost - costSold};
  }
  state.revision++;
  state.trades = [{id:state.revision, symbol, side, quantity, price:executionPrice, amount, realized, time:now}, ...state.trades].slice(0, 100);
  return state;
}

export function migrateMarketToQar(saved){
 if(saved?.version!==2||!Array.isArray(saved.companies))return null;
 const state=structuredClone(saved),convert=usdCentsToQarCents;
 state.version=3;state.currency='QAR';state.startingCash=convert(saved.startingCash||MARKET_START_CASH);
 state.cash=convert(state.cash);state.realized=convert(state.realized);
 for(const company of state.companies){for(const key of ['price','referencePrice','previous','open','high','low','eps','bid','ask','sessionOpen'])if(Number.isFinite(company[key]))company[key]=convert(company[key]);company.history=company.history.map(convert);company.candles=company.candles.map(bar=>({...bar,open:convert(bar.open),high:convert(bar.high),low:convert(bar.low),close:convert(bar.close)}));}
 for(const h of Object.values(state.holdings))h.cost=convert(h.cost);
 for(const t of state.trades)for(const key of ['price','amount','realized'])t[key]=convert(t[key]);
 state.nextNewsTick=state.tick+1;
 return upgradeMarketCompanies(state,state.lastTickAt);
}

// Extend saved portfolios without resetting their cash, positions, or trade history.
export function upgradeMarketCompanies(saved,now=Date.now(),random=Math.random){
 if(validMarket(saved))return saved.futureVersion===2&&saved.storyState&&Array.isArray(saved.futureEvents)?saved:ensureFutureEvents(structuredClone(saved));
 if(saved?.version!==3||saved.currency!=='QAR'||!Array.isArray(saved.companies)||!saved.companies.length)return null;
 const symbols=saved.companies.map(c=>c.symbol);
 if(new Set(symbols).size!==symbols.length||symbols.some(symbol=>!marketCompanies.some(c=>c.symbol===symbol)))return null;
 const fresh=createMarket(now,random),state=structuredClone(saved);
 state.companies=marketCompanies.map(profile=>state.companies.find(c=>c.symbol===profile.symbol)||fresh.companies.find(c=>c.symbol===profile.symbol));
 return validMarket(state)?ensureFutureEvents(state):null;
}
