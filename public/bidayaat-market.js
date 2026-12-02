import {futureWindowEvents,futureWindowLabel,renderFutureEvents,countdownLabel} from './market-future.js';
import {createMarket, validMarket, advanceMarket, executeTrade, portfolioValue, MARKET_INTERVAL, MARKET_START_CASH, marketRegime, marketConditions, setMarketCondition, resetPracticeMarket, marketReference, migrateMarketToQar, upgradeMarketCompanies} from './market-engine.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money = cents => new Intl.NumberFormat('en', {minimumFractionDigits:2,maximumFractionDigits:2}).format(cents / 100);
const signedMoney = cents => `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${money(Math.abs(cents))}`;

export function mountMarket(root, userId) {
  const key = `bidayaat-market-v3-qar-${userId}`;
  const backupKey=key+'-before-reset';
  let state;
  let selected = 'MVID';
  let chartMode = 'candles';
  let chartRange = 90;
  let previousQuotes = {};
  let frozenChart = false;
  let side = 'buy';
  let disposed = false;
  let busy = false;
  let lastNews = '';
  let newsTab='latest',futureHours=1,lastFuture='';
  let lastTrades = null;
  let lastHoldings = '';

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      const expanded=upgradeMarketCompanies(saved);if(expanded){if(expanded!==saved)localStorage.setItem(key,JSON.stringify(expanded));return expanded;}
      const old=JSON.parse(localStorage.getItem(`bidayaat-market-v2-${userId}`)||'null');const converted=migrateMarketToQar(old);if(converted){localStorage.setItem(key,JSON.stringify(converted));return converted;}
    } catch {}
    return state || createMarket();
  }
  state = read();
  root.innerHTML = `<section class="market-page" aria-live="off"><div class="container">
    <header class="market-page-heading"><div><p class="eyebrow">Practice market</p><h1>Bidayaat Market</h1><p>Follow companies, read the news, and manage your investments.</p></div><div class="market-header-actions"><button class="btn btn-outline" data-market-action="news">Company news <span class="market-news-count">${state.news.length}</span></button><button class="btn btn-quiet" data-market-action="reset">Reset market</button></div></header>
    <section class="market-pulse" aria-label="Market snapshot">
      <div class="market-snapshot-tile"><span class="snapshot-label">Market index</span><strong class="snapshot-value" data-market-index></strong><small class="snapshot-caption">Bidayaat 20 · starts at 100</small></div>
      <div class="market-snapshot-tile"><span class="snapshot-label">Companies moving</span><div class="snapshot-value market-breadth-values" data-market-breadth aria-label="Company price directions"><div><b data-market-up>0</b><small>Up</small></div><div><b data-market-down>0</b><small>Down</small></div><div><b data-market-flat>20</b><small>Flat</small></div></div><small class="snapshot-caption">Compared with their starting prices</small></div>
      <div class="market-snapshot-tile market-condition-control"><label class="snapshot-label" for="market-condition">Trading conditions</label><select id="market-condition" data-market-condition>${marketConditions.map(c=>`<option value="${c.id}">${c.label}</option>`).join('')}</select><small class="snapshot-caption" data-market-regime></small></div>
      <div class="market-snapshot-tile"><span class="snapshot-label">Market time</span><strong class="snapshot-value" data-market-clock></strong><small class="snapshot-caption" data-market-day></small></div>
    </section><p class="market-condition-help" data-condition-help></p><div class="market-account" aria-label="Virtual portfolio summary">
      <div class="market-cash-card"><span>Available cash</span><strong><span data-market-cash>${money(state.cash)}</span><small> QAR</small></strong><div class="market-reset-notice" data-reset-notice role="status" hidden><span>Market restarted</span><button class="market-undo-link" data-market-action="undo-reset">Restore previous market</button></div></div>
      <div><span>Total value · cash + shares</span><strong><span data-market-value>${money(portfolioValue(state))}</span><small> QAR</small></strong></div>
      <div><span>Total profit / loss</span><strong data-market-profit>${signedMoney(portfolioValue(state) - (state.startingCash||MARKET_START_CASH))} QAR</strong></div>
    </div>
    <details class="lesson-detail market-how-to"><summary>How to use this market</summary><ol><li>Read company news and compare the businesses.</li><li>Select a company, compare its bid and ask, enter a share quantity, and choose Buy.</li><li>Follow your holdings below. Sell shares to turn them back into available cash.</li></ol><p>Buy orders execute at the current ask; sells execute at the bid. The difference is the spread, a real cost in this simulation. Quotes may change before submission. News can influence prices, but it cannot guarantee a profit.</p></details>
    <div class="market-workspace">
      <section class="panel market-watch"><h2>Companies <small>QAR · change since simulation start</small></h2><div class="field market-search"><label for="market-search">Find a company</label><input id="market-search" type="search" placeholder="Name or symbol" autocomplete="off"></div><p class="market-search-empty" data-market-search-empty hidden>No matching companies.</p><div class="market-watch-list" role="group" aria-label="Choose a fictional company">${state.companies.map(company => `<button class="market-watch-row" data-market-action="company" data-symbol="${company.symbol}" aria-pressed="${company.symbol === selected}"><span><strong>${esc(company.name)}</strong><small>${company.symbol} · ${esc(company.sector)}</small></span><span class="market-watch-quote"><strong data-price="${company.symbol}">${money(company.price)}</strong><small data-change="${company.symbol}">0.00%</small></span></button>`).join('')}</div></section>
      <section class="panel market-trading" aria-label="Selected company and order">
        <header class="market-company-heading"><div><p class="eyebrow" data-market-sector></p><h2 data-market-name></h2></div><div><strong data-market-selected-price></strong><span data-market-selected-change></span></div></header>
        <p class="market-company-about" data-market-about></p><article class="market-latest-news"><span>Latest company update</span><strong data-market-company-news></strong></article>
        <div class="market-chart-controls"><div role="group" aria-label="Chart type"><button type="button" data-market-action="chart-mode" data-mode="candles" aria-pressed="true">Candles</button><button type="button" data-market-action="chart-mode" data-mode="line" aria-pressed="false">Line</button></div><div role="group" aria-label="Chart window"><button type="button" data-market-action="chart-range" data-range="30" aria-pressed="false">30m</button><button type="button" data-market-action="chart-range" data-range="90" aria-pressed="true">90m</button><button type="button" data-market-action="chart-range" data-range="180" aria-pressed="false">3h</button><button type="button" data-market-action="pause-chart" aria-pressed="false">Pause chart</button></div></div><div class="market-price-chart"><div class="market-y-axis" aria-hidden="true"><span data-market-y="0"></span><span data-market-y="1"></span><span data-market-y="2"></span><span data-market-y="3"></span></div><svg viewBox="0 0 800 240" preserveAspectRatio="none" role="img" aria-label="Simulated share-price history for the selected company"><path d="M10 10H790 M10 68.33H790 M10 126.67H790 M10 185H790" class="market-grid"/><path class="simulated-price-line" data-market-line/><g data-market-candles></g><circle class="simulated-price-dot" data-market-dot r="4"/></svg><div class="market-price-range"><span data-market-chart-start>Earlier</span><span data-market-range></span><span>Now</span></div></div>
        <div class="market-quote-details"><div><span>Sell price · bid</span><strong data-market-bid></strong></div><div><span>Buy price · ask</span><strong data-market-ask></strong></div><div><span>High / low</span><strong data-market-highlow></strong></div><div><span>Shares traded</span><strong data-market-volume></strong></div></div><p class="market-chart-help">Candles show open, high, low, and close for each simulated minute. Volume bars sit below. <span data-market-chart-status></span></p><div class="market-company-facts"><div><span>Model earnings / share</span><strong data-market-eps></strong></div><div><span>Model P/E</span><strong data-market-pe></strong></div><div><span>Your shares</span><strong data-market-owned></strong></div></div>
        <details class="market-number-help"><summary>Understand these numbers</summary><p>Earnings per share is annual profit divided by the number of shares. Price / earnings compares today’s share price with that profit per share. These earnings are illustrative inputs for the parody company, not the real company’s reported figures; a lower ratio alone cannot establish a better investment.</p></details>
        <form class="market-order" data-market-order>
          <div class="market-order-tabs" role="group" aria-label="Order type"><button type="button" data-market-action="side" data-side="buy" aria-pressed="true">Buy</button><button type="button" data-market-action="side" data-side="sell" aria-pressed="false">Sell</button></div>
          <div class="market-order-fields"><div class="field"><label for="market-quantity">Number of shares</label><input id="market-quantity" name="quantity" type="number" min="1" step="1" value="1" required inputmode="numeric"></div><div class="market-estimate"><span data-market-estimate-label>Estimated cost</span><strong data-market-estimate></strong></div></div>
          <p class="market-order-message" data-market-message role="status"></p>
          <button class="btn btn-primary btn-block" type="submit" data-market-submit>Buy shares</button>
        </form>
      </section>
    </div>
    <section class="panel market-portfolio"><h2>Your holdings</h2><div data-market-holdings></div></section>
    <details class="lesson-detail market-reference-help"><summary>About this market</summary><p>Practice prices use either a dated market reference converted to QAR or a fictional starting price. Trading, company updates, and earnings inputs are simulated.</p><div data-market-references></div></details><details class="lesson-detail market-trade-history"><summary>Trade history</summary><div data-market-trades></div></details>
    <dialog class="market-news-dialog" aria-labelledby="market-news-title"><header><div><p class="eyebrow">Fictional company updates</p><h2 id="market-news-title">Company news</h2></div><button class="btn btn-outline btn-small" data-market-action="close-news">Close</button></header><div class="market-news-tabs" role="group" aria-label="Company news view"><button class="btn btn-small btn-outline" data-market-action="news-tab" data-tab="latest" aria-pressed="true">Latest news</button><button class="btn btn-small btn-quiet" data-market-action="news-tab" data-tab="future" aria-pressed="false">Look ahead</button></div><section data-news-latest><p class="market-news-intro">Read what changed, then open a company to decide whether to buy, hold, or sell.</p><button class="btn btn-outline btn-small market-news-refresh" data-market-action="refresh-news">Show latest updates</button><article class="market-latest-news market-live-news"><span>Latest update · live</span><strong data-market-live-headline></strong></article><div data-market-news></div></section><section data-news-future hidden><div class="future-intro"><p class="eyebrow">Learning aid · scripted future</p><h3>See the next moves.</h3><p>See scheduled rises and drops before they happen. Review a company to decide what to buy, hold, or sell.</p><small>A scripted learning aid. Real market moves remain uncertain.</small></div><div class="market-future-horizons" role="group" aria-label="Look-ahead window"><button class="btn btn-small btn-outline" data-market-action="future-window" data-hours="1" aria-pressed="true">Next hour</button><button class="btn btn-small btn-quiet" data-market-action="future-window" data-hours="3" aria-pressed="false">1–3 hours</button><button class="btn btn-small btn-quiet" data-market-action="future-window" data-hours="5" aria-pressed="false">3–5 hours</button></div><p class="future-time-help">1 market hour = 1 minute here. Prices still move between events.</p><h4 class="future-window-title" data-future-window-title>Events in the next market hour</h4><div data-market-future></div></section></dialog><dialog class="market-reset-dialog" aria-labelledby="market-reset-title"><p class="eyebrow">A fresh practice round</p><h2 id="market-reset-title">Start again with 10,000 QAR?</h2><p>Your current shares and trades will clear. Prices, news, and the market clock start fresh, with Automatic conditions.</p><p class="fine">Your lessons and classrooms stay saved. You can restore your previous market from the cash card.</p><p class="market-order-message" data-reset-error role="alert"></p><div class="market-reset-actions"><button class="btn btn-outline" data-market-action="cancel-reset">Cancel</button><button class="btn btn-primary" data-market-action="confirm-reset">Start fresh</button></div></dialog>
  </div></section>`;

  const find = selector => root.querySelector(selector);
  const message = find('[data-market-message]');
  const dialog = find('.market-news-dialog');
  const resetDialog=find('.market-reset-dialog');
  const quantity = find('#market-quantity');

  function update() {
    if (disposed) return;
    find('[data-reset-notice]').hidden=!localStorage.getItem(backupKey);
    const company = state.companies.find(item => item.symbol === selected);
    const value = portfolioValue(state);
    find('[data-market-cash]').textContent = money(state.cash);
    find('[data-market-value]').textContent = money(value);
    const advancing=state.companies.filter(c=>c.price>c.open).length;
    const declining=state.companies.filter(c=>c.price<c.open).length;
    const flat=state.companies.length-advancing-declining;
    const index=state.companies.reduce((sum,c)=>sum+c.price/c.open,0)/state.companies.length*100;
    find('[data-market-index]').textContent=index.toFixed(2);
    find('[data-market-up]').textContent=advancing;find('[data-market-down]').textContent=declining;find('[data-market-flat]').textContent=flat;find('[data-market-breadth]').setAttribute('aria-label',`${advancing} up, ${declining} down, ${flat} flat`);
    const mode=state.conditionMode||'auto',condition=marketConditions.find(c=>c.id===mode)||marketConditions[0];
    find('#market-condition').value=mode;
    find('[data-market-regime]').textContent=mode==='auto'?'Now: '+marketRegime(state):'Selected by you';
    find('[data-condition-help]').textContent=condition.description+(mode==='auto'?'':' Individual stocks and scheduled events can still move against the wider trend.');
    const sessionMinute=570+state.tick%390;
    find('[data-market-clock]').textContent=`${String(Math.floor(sessionMinute/60)).padStart(2,'0')}:${String(sessionMinute%60).padStart(2,'0')}`;
    find('[data-market-day]').textContent=`Day ${Math.floor(state.tick/390)+1} · simulation clock`;
    const profit = find('[data-market-profit]');
    profit.textContent = `${signedMoney(value - (state.startingCash||MARKET_START_CASH))} QAR`;
    profit.dataset.direction = value >= (state.startingCash||MARKET_START_CASH) ? 'up' : 'down';
    for (const item of state.companies) {
      const priceCell=find(`[data-price="${item.symbol}"]`);
      priceCell.textContent=money(item.price);
      if(previousQuotes[item.symbol]!==item.price){priceCell.dataset.flash=item.price>previousQuotes[item.symbol]?'up':'down';previousQuotes[item.symbol]=item.price;}else delete priceCell.dataset.flash;
      const change = (item.price / item.open - 1) * 100;
      const quote = find(`[data-change="${item.symbol}"]`);
      quote.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
      quote.dataset.direction = change >= 0 ? 'up' : 'down';
      find(`[data-symbol="${item.symbol}"]`).setAttribute('aria-pressed', String(selected === item.symbol));
    }
    find('[data-market-sector]').textContent = `${company.symbol} · ${company.sector}`;
    find('[data-market-name]').textContent = company.name;
    find('[data-market-about]').textContent = company.about;
    find('[data-market-company-news]').textContent=state.news.find(n=>n.symbol===company.symbol)?.headline||'No new announcement. Watch the market and company news.';
    find('[data-market-selected-price]').textContent = `${money(company.price)} QAR`;
    const change = (company.price / company.open - 1) * 100;
    const selectedChange = find('[data-market-selected-change]');
    selectedChange.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}% since this market began`;
    selectedChange.dataset.direction = change >= 0 ? 'up' : 'down';
    find('[data-market-eps]').textContent = `${money(company.eps)} QAR`;
    find('[data-market-pe]').textContent = `${(company.price / company.eps).toFixed(1)}×`;
    find('[data-market-owned]').textContent = state.holdings[selected]?.quantity || 0;
    find('[data-market-bid]').textContent=`${money(company.bid)} QAR`;
    find('[data-market-ask]').textContent=`${money(company.ask)} QAR`;
    find('[data-market-highlow]').textContent=`${money(company.high)} / ${money(company.low)}`;
    find('[data-market-volume]').textContent=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(company.volume);
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===chartMode)));
    root.querySelectorAll('[data-range]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.range)===chartRange)));
    find('[data-market-chart-status]').textContent=frozenChart?'Chart paused; quotes and orders remain active.':'';
    if(!frozenChart) {
      const bars=company.candles.slice(-chartRange), history=bars.map(b=>b.close);
      const low=Math.min(...bars.map(b=>b.low))*.997,high=Math.max(...bars.map(b=>b.high))*1.003;
      const y=price=>10+(high-price)/(high-low)*175;
      const x=i=>10+i/Math.max(1,bars.length-1)*780;
      const line=find('[data-market-line]'),dot=find('[data-market-dot]');
      line.style.display=chartMode==='line'?'':'none';dot.style.display=chartMode==='line'?'':'none';
      line.setAttribute('d',history.map((price,i)=>`${i?'L':'M'}${x(i)} ${y(price)}`).join(' '));
      dot.setAttribute('cx',x(bars.length-1));dot.setAttribute('cy',y(history.at(-1)));
      const width=Math.max(2,Math.min(9,600/bars.length));
      const maxVolume=Math.max(...bars.map(b=>b.volume),1);
      find('[data-market-candles]').innerHTML=bars.map((bar,i)=>`<g class="sim-candle ${bar.close>=bar.open?'up':'down'}">${chartMode==='candles'?`<path d="M${x(i)} ${y(bar.high)}V${y(bar.low)}"/><rect x="${x(i)-width/2}" y="${Math.min(y(bar.open),y(bar.close))}" width="${width}" height="${Math.max(1,Math.abs(y(bar.open)-y(bar.close)))}"/>`:''}<rect x="${x(i)-width/2}" y="${232-bar.volume/maxVolume*30}" width="${width}" height="${bar.volume/maxVolume*30}" opacity=".25"/></g>`).join('');
      find('[data-market-range]').textContent='Share price (QAR) · volume below';
      find('[data-market-chart-start]').textContent=`${bars.length-1} simulated min ago`;
      for(let tick=0;tick<4;tick++)find(`[data-market-y="${tick}"]`).textContent=money(Math.round(high-(high-low)*tick/3));
    }
    find('[data-market-eps]').title = 'Annual earnings per share in this fictional company profile.';
    find('[data-market-estimate-label]').textContent = side === 'buy' ? 'Estimated cost' : 'Estimated proceeds';
    const amount = Number(quantity.value) * (side==='buy'?company.ask:company.bid);
    find('[data-market-estimate]').textContent = Number.isSafeInteger(amount) && amount > 0 ? `${money(amount)} QAR` : '—';
    find('[data-market-submit]').textContent = `${side === 'buy' ? 'Buy' : 'Sell'} ${company.symbol} shares`;
    find('[data-market-submit]').disabled = busy;
    root.querySelectorAll('[data-side]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.side === side)));
    find('[data-market-live-headline]').textContent=state.news[0]?`${state.news[0].company} · ${state.news[0].headline}`:'Waiting for company news.';
    const futureEvents=futureWindowEvents(state,futureHours),futureId=futureHours+':'+futureEvents.map(e=>e.id).join(',')+':'+JSON.stringify(state.holdings);
    find('[data-future-window-title]').textContent=futureWindowLabel(futureHours);
    if(lastFuture!==futureId){lastFuture=futureId;find('[data-market-future]').innerHTML=renderFutureEvents(state,futureHours);}
    for(const event of futureEvents){const countdown=find(`[data-future-countdown="${event.id}"]`);if(countdown)countdown.textContent='In '+countdownLabel(event.tick-state.tick)+' market time';}
    root.querySelectorAll('[data-future-current]').forEach(node=>{const c=state.companies.find(c=>c.symbol===node.dataset.futureCurrent);node.textContent='Now '+money(c.price)+' QAR';});
    const newsId = state.news.map(item => item.id).join(',');
    find('.market-news-count').textContent=state.news.length;
    const newsRefresh=find('[data-market-action="refresh-news"]');
    newsRefresh.textContent=lastNews!==newsId?'Show latest updates':'You’re up to date';
    if (lastNews !== newsId && !dialog.open) {
      lastNews = newsId;
      find('.market-news-count').textContent = state.news.length;
      find('[data-market-news]').innerHTML = state.news.map(item => `<article class="market-news-story"><p>${esc(item.company)} · ${new Date(item.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})}</p><h3>${esc(item.headline)}</h3><p class="market-news-why">Why it matters</p><p>${esc(item.body)}</p><button class="btn btn-outline btn-small" data-market-action="news-company" data-symbol="${item.symbol}">View ${esc(item.company)}</button></article>`).join('');
    }
    const holdingsId = JSON.stringify(state.holdings) + state.tick;
    if (lastHoldings !== holdingsId) {
      lastHoldings = holdingsId;
      const held = state.companies.filter(item => state.holdings[item.symbol]?.quantity > 0);
      find('[data-market-holdings]').innerHTML = held.length ? `<div class="market-table-wrap"><table class="market-holdings-table"><thead><tr><th>Company</th><th>Shares</th><th>Average cost</th><th>Value</th><th>Profit / loss</th></tr></thead><tbody>${held.map(item => {
        const holding = state.holdings[item.symbol];
        const pnl = holding.quantity * item.price - holding.cost;
        return `<tr><td><button class="market-holding-link" data-market-action="company" data-symbol="${item.symbol}">${esc(item.name)}</button></td><td>${holding.quantity}</td><td>${money(holding.cost / holding.quantity)}</td><td>${money(holding.quantity * item.price)}</td><td data-direction="${pnl >= 0 ? 'up' : 'down'}">${signedMoney(pnl)}</td></tr>`;
      }).join('')}</tbody></table></div><p class="fine">Values and profit / loss shown in QAR. Realized profit / loss ${signedMoney(state.realized)} QAR.</p>` : '<p class="market-empty-holdings">No shares held. Your available cash is shown above. Select a company to place a practice order.</p>';
    }
    const tradeId = state.trades.map(item => item.id).join(',');
    if (lastTrades !== tradeId) {
      lastTrades = tradeId;
      find('[data-market-trades]').innerHTML = state.trades.length ? state.trades.slice(0, 20).map(trade => `<div class="market-trade-row"><strong>${trade.side === 'buy' ? 'Bought' : 'Sold'} ${trade.quantity} ${trade.symbol}</strong><span>${money(trade.price)} QAR / share</span><span>${money(trade.amount)} QAR</span></div>`).join('') : '<p>Your completed orders will appear here.</p>';
    }
  }

  async function transact(change) {
    const operation = () => {
      if (disposed) return;
      const latest = advanceMarket(read());
      state = change(latest);
      localStorage.setItem(key, JSON.stringify(state));
      update();
    };
    if (navigator.locks) await navigator.locks.request(key, operation);
    else operation();
  }

  async function submit(event) {
    if (!event.target.matches('[data-market-order]')) return;
    event.preventDefault();
    if (busy || !quantity.reportValidity()) return;
    busy = true;
    const order = {symbol:selected, side, quantity:Number(quantity.value)};
    message.textContent = '';
    update();
    try {
      await transact(latest => executeTrade(latest, order));
      const trade = state.trades[0];
      message.textContent = `${order.side === 'buy' ? 'Bought' : 'Sold'} ${order.quantity} ${order.symbol} at ${money(trade.price)} QAR per share. Total ${money(trade.amount)} QAR.`;
      message.dataset.error = 'false';
    } catch (error) {
      message.textContent = error.message;
      message.dataset.error = 'true';
    } finally { busy = false; update(); }
  }

  function resetView(){newsTab='latest';futureHours=1;find('[data-news-latest]').hidden=false;find('[data-news-future]').hidden=true;root.querySelectorAll('[data-market-action="news-tab"]').forEach(b=>{const active=b.dataset.tab==='latest';b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});root.querySelectorAll('[data-market-action="future-window"]').forEach(b=>{const active=b.dataset.hours==='1';b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});selected='MVID';chartMode='candles';chartRange=90;frozenChart=false;side='buy';previousQuotes={};lastNews='';lastTrades=null;lastHoldings='';lastFuture='';quantity.value=1;find('#market-search').value='';root.querySelectorAll('.market-watch-row').forEach(row=>row.hidden=false);find('[data-market-search-empty]').hidden=true;const pause=find('[data-market-action="pause-chart"]');pause.textContent='Pause chart';pause.setAttribute('aria-pressed','false');message.textContent='';}
  async function changeCondition(event){if(!event.target.matches('[data-market-condition]'))return;const mode=event.target.value;try{await transact(latest=>setMarketCondition(latest,mode));}catch(error){message.textContent=error.message;update();}}
  async function click(event) {
    const button = event.target.closest('[data-market-action]');
    if (!button) return;
    const action = button.dataset.marketAction;
    if(action==='reset'){find('[data-reset-error]').textContent='';resetDialog.showModal();return;}
    if(action==='cancel-reset'){resetDialog.close();return;}
    if(action==='confirm-reset'||action==='undo-reset'){
      if(busy)return;busy=true;button.disabled=true;
      try{
        await transact(latest=>{
          if(action==='confirm-reset'){localStorage.setItem(backupKey,JSON.stringify(latest));resetView();return resetPracticeMarket(latest);}
          const saved=JSON.parse(localStorage.getItem(backupKey)||'null'),restored=upgradeMarketCompanies(saved);if(!restored)throw new Error('There is no saved market to restore.');resetView();restored.lastTickAt=Date.now();restored.revision=latest.revision+1;return restored;
        });
        if(action==='undo-reset')localStorage.removeItem(backupKey);
        find('[data-reset-notice]').hidden=action==='undo-reset';
        if(resetDialog.open)resetDialog.close();
      }catch(error){(resetDialog.open?find('[data-reset-error]'):message).textContent=error.message;state=read();}
      finally{busy=false;button.disabled=false;update();}return;
    }
    if(action==='chart-mode'){chartMode=button.dataset.mode;frozenChart=false;}
    if(action==='chart-range'){chartRange=Number(button.dataset.range);frozenChart=false;}
    if(action==='pause-chart'){frozenChart=!frozenChart;}
    const pause=find('[data-market-action="pause-chart"]');pause.textContent=frozenChart?'Resume chart':'Pause chart';pause.setAttribute('aria-pressed',String(frozenChart));
    if(['chart-mode','chart-range','pause-chart'].includes(action))update();
    if (action === 'company' || action === 'news-company' || action==='future-company') {
      selected = button.dataset.symbol;
      if(action==='news-company'||action==='future-company'){find('#market-search').value='';root.querySelectorAll('.market-watch-row').forEach(row=>row.hidden=false);find('[data-market-search-empty]').hidden=true;}
      frozenChart=false;pause.textContent='Pause chart';pause.setAttribute('aria-pressed','false');
      if(action==='future-company'){const owned=state.holdings[selected]?.quantity||0;side=button.dataset.futureDirection==='down'&&owned?'sell':'buy';quantity.value=owned&&side==='sell'?owned:1;}
      message.textContent = '';
      if (dialog.open) dialog.close();
      update();
      find('[data-market-name]').scrollIntoView({block:'nearest',behavior:'smooth'});
    }
    if (action === 'side') { side = button.dataset.side; message.textContent = ''; update(); }
    if(action==='news-tab'){newsTab=button.dataset.tab;find('[data-news-latest]').hidden=newsTab!=='latest';find('[data-news-future]').hidden=newsTab!=='future';root.querySelectorAll('[data-market-action="news-tab"]').forEach(b=>{const active=b.dataset.tab===newsTab;b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});dialog.scrollTop=0;}
    if(action==='future-window'){futureHours=Number(button.dataset.hours);root.querySelectorAll('[data-market-action="future-window"]').forEach(b=>{const active=Number(b.dataset.hours)===futureHours;b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});update();}
    if (action === 'news') {lastNews='';update();dialog.showModal();}
    if(action==='refresh-news'){dialog.close();lastNews='';update();dialog.showModal();}
    if (action === 'close-news') dialog.close();
  }
  function input(event) { if (event.target === quantity) update();if(event.target.id==='market-search'){const query=event.target.value.trim().toLowerCase();let visible=0;for(const row of root.querySelectorAll('.market-watch-row')){const company=state.companies.find(c=>c.symbol===row.dataset.symbol);row.hidden=!`${company.name} ${company.symbol} ${company.sector}`.toLowerCase().includes(query);if(!row.hidden)visible++;}find('[data-market-search-empty]').hidden=visible>0;} }
  function refresh(event) { if (!event || event.key === key) { state = read(); update(); } }
  root.addEventListener('click', click);
  root.addEventListener('submit', submit);
  root.addEventListener('input', input);
  root.addEventListener('change',changeCondition);
  window.addEventListener('storage', refresh);
  find('[data-market-references]').innerHTML=state.companies.map(c=>`<p><strong>${esc(c.name)}</strong> · starting reference ${money(c.referencePrice)} QAR</p>`).join('');
  find('[data-reset-notice]').hidden=!localStorage.getItem(backupKey);
  update();
  transact(latest => latest).catch(error => { message.textContent = `Saving is unavailable. ${error.message}`; });
  const timer = setInterval(() => {
    if (!document.hidden && !busy) transact(latest => latest).catch(error => { message.textContent = error.message; });
  }, MARKET_INTERVAL);
  return () => {
    disposed = true;
    clearInterval(timer);
    if (dialog.open) dialog.close();
    if(resetDialog.open)resetDialog.close();
    root.removeEventListener('click', click);
    root.removeEventListener('submit', submit);
    root.removeEventListener('input', input);
    root.removeEventListener('change',changeCondition);
    window.removeEventListener('storage', refresh);
  };
}
