// Candle stories describe the simulated order flow that produces each move.
// Hashing avoids consuming the engine RNG or rerolling a story on inspection.
const desks=['Cedar','Harbour','Juniper','Atlas','Meridian','Orion','Solstice','Keystone'];
const shareCount=new Intl.NumberFormat('en');
function hash(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
export function describeTapeMove(company,tick,kind,value,volume){
 const seed=hash(company.symbol+':'+tick+':'+kind),desk=desks[(seed>>>8)%desks.length],up=value>=0;
 const shares=shareCount.format(Math.max(1,Math.round(volume/4)));
 const sector=company.sector.toLowerCase();
 const flows=[
  [`${desk} builds a position in ${company.name}`,`${desk} trims its ${company.name} position`,`${desk}, a fictional fund, ${up?'split a purchase':'split a sale'} into smaller orders. The simulated order flow favoured ${up?'buyers':'sellers'} while those orders reached the market.`,`Large orders can move a price even without a new company announcement.`],
  [`Short sellers race to buy back ${company.symbol}`,`Stop-loss orders add to ${company.symbol} selling`,`As ${company.name} ${up?'rose, traders who had bet against it bought shares back to limit their losses':'fell, simulated traders’ preset sell levels were triggered'}. Those extra ${up?'buy':'sell'} orders pushed in the same direction.`,`A move can trigger more orders and briefly feed on itself.`],
  [`${company.symbol} catches a second wind`,`The earlier ${company.symbol} rally runs out of buyers`,`Short-term traders ${up?'joined the upward move':'locked in gains after the earlier rise'}. The simulated flow changed as momentum traders ${up?'added exposure':'sold their positions'}.`,`Momentum describes trading behaviour; it does not prove that the business is worth more or less.`],
  [`A quiet order book lifts ${company.symbol}`,`A thin order book magnifies the ${company.symbol} dip`,`There were fewer ${up?'sell':'buy'} orders available near the last price. Orders crossing that thin book moved the quote ${up?'up':'down'} more easily. About ${shares} shares are represented by this slice of the candle’s simulated activity.`,`Low liquidity can make a modest order produce an outsized move.`],
  [`${desk} rebalances into ${sector}`,`${desk} rebalances away from ${sector}`,`A fictional portfolio rebalance ${up?'added':'reduced'} exposure to ${company.name}. The resulting ${up?'purchases':'sales'} changed the immediate balance of orders.`,`A fund may trade to change its portfolio weights, even when nothing new happens at the company.`],
  [`Bargain hunters step into ${company.symbol}`,`Early buyers take profits in ${company.symbol}`,`Traders judged the recent price ${up?'low enough to try buying':'high enough to sell into'}. Their ${up?'bids absorbed available shares':'offers met the remaining demand'}, shifting the simulated quote.`,`Different investors can react to the same price differently.`],
  [`${company.symbol} wins a larger slice of the trading basket`,`${company.symbol} loses weight in a trading basket`,`A simulated basket order ${up?'bought':'sold'} ${company.name} alongside related shares. The stock moved with the flow rather than a fresh earnings report.`,`Basket trading links companies that investors hold together.`],
  [`Buy orders arrive after a cautious opening`,`Sell orders arrive after an upbeat opening`,`The first direction did not last. ${desk}’s fictional trading desk ${up?'added bids':'added offers'} as it adjusted its short-term exposure. The newer orders tilted this minute ${up?'higher':'lower'}.`,`One candle can reverse the previous one; a short move is not a settled trend.`],
  [`${company.name} rebounds as selling eases`,`${company.name} slips as buying dries up`,`The earlier ${up?'selling':'buying'} pressure eased. With fewer orders on that side of the book, the next ${up?'buyers paid higher offers':'sellers accepted lower bids'}.`,`A price can change because one side steps back, not only because the other side grows.`],
  [`${desk} spreads a purchase across the session`,`${desk} spreads a sale across the session`,`${desk}’s fictional execution desk released another part of a larger ${up?'buy':'sell'} order. This minute captured one piece of that ongoing activity.`,`Splitting an order can spread its price impact over several candles.`],
  [`Traders rotate cash into ${company.symbol}`,`Traders free up cash from ${company.symbol}`,`Simulated investors ${up?'put available cash to work in':'raised cash by selling'} ${company.name}. Their orders added ${up?'demand':'supply'} at the current quote.`,`Investor cash needs can affect a price independently of the company’s latest results.`],
  [`The bid strengthens for ${company.name}`,`The offer grows for ${company.name}`,`More simulated orders queued on the ${up?'buy':'sell'} side. As trades matched, the available quote moved ${up?'higher':'lower'} during this candle.`,`The order book connects buying and selling interest to the price you can trade at.`],
 ];
 let [title,down,detail,lesson]=flows[seed%flows.length];title=up?title:down;
 if(kind==='sector'){
  title=`${company.sector} ${up?'attracts fresh buying':'faces a wave of selling'}`;
  detail=`A simulated sector basket ${up?'added':'cut'} exposure to companies like ${company.name}. ${desk} traded the group together, so this part of the move came from shared ${up?'demand':'selling pressure'}, not a company-specific announcement.`;
  lesson='Watch peers: a stock can move because investors reassess its whole industry.';
 }else if(kind==='market'){
  title=`${desk} ${up?'adds risk across the market':'cuts risk across the market'}`;
  detail=`A broad simulated ${up?'buying':'selling'} wave reached ${company.name} along with other companies. Its sensitivity to the market amplified or softened that pressure.`;
  lesson='Separate the business story from a move affecting the wider market.';
 }else if(kind==='reference'){
  title=`${company.symbol} ${up?'recovers toward':'cools toward'} its reference price`;
  detail=`The simulator’s balancing rule nudged ${company.name} ${up?'up from below':'down from above'} its starting reference. That rule contributed to this candle alongside other trading pressures.`;
  lesson='A simulation rule is a learning assumption, not proof of an asset’s fair value.';
 }
 return {title,detail:`${detail} What to notice: ${lesson}`};
}

// Enrich recorded routine moves from older saves without changing their prices.
export function enrichRecordedStories(state){
 for(const company of state.companies){for(const bar of company.candles){
  const move=bar.move;if(!move||move.storyVersion===2)continue;
  const kindFor=title=>title==='Normal buying and selling'?'flow':title?.endsWith(' sector trading')?'sector':title==='Price moving toward its starting reference'?'reference':['Two-way trade','Risk-on rally','Risk-off selling','Volatility spike'].includes(title)?'market':null;
  const kind=kindFor(move.title);
  if(kind){const cause=describeTapeMove(company,move.tick,kind,move.change,bar.volume);move.title=cause.title;move.detail=cause.detail;}
  for(const driver of move.drivers||[]){const driverKind=driver.kind||kindFor(driver.title);if(driverKind&&driverKind!=='news')Object.assign(driver,describeTapeMove(company,move.tick,driverKind,driver.value,bar.volume));}
  move.storyVersion=2;
 }}
 return state;
}
