import {track} from './metrics.js';
import {breakdown,portfolioLesson,orderImpact} from './portfolio-guide.js';
import {marketRequest,mergeQuotes} from './market-client.js';
import {appLoadingMarkup} from './app-loading.js';
import {qatarTime,qatarDate,qatarTimestamp} from './market-time.js';
import {limitSellQuantity} from './order-processing.js';
import {companyMarketNews} from './market-news.js';

import {readMarketSnapshot} from './market-storage.js';
import {futureWindowEvents,futureWindowLabel,renderFutureEvents,countdownLabel} from './market-future.js';
import {createMarket, executeTrade, portfolioValue, MARKET_INTERVAL, MARKET_START_CASH, marketRegime, marketReference} from './market-engine.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const currencyFormat = new Intl.NumberFormat('en', {minimumFractionDigits:2,maximumFractionDigits:2});
const volumeFormat = new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1});
const money = cents => currencyFormat.format(cents / 100);
const signedMoney = cents => `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${money(Math.abs(cents))}`;

export function mountMarket(root, userId, getToken) {
  const key = `bidayaat-market-v3-qar-${userId}`;
  let epoch, undoUntil=0, pendingRead=false, lastChart='', revision=-1;
  let state;
  let hasBackup=false;
  let selected = 'MVID';
  let chartMode = 'line';
  let chartRange = 90;
  let previousQuotes = {};
  let frozenChart = false;
  let renderedBars=[], inspectedIndex=0;
  let side = 'buy';
  let disposed = false;
  let busy = false;

  let lastNews = '';
  let newsFilter=selected;
  let newsTab='latest',futureHours=1,lastFuture='';
  let lastTrades = null;
  let lastHoldings = '';

  state=createMarket();
  root.classList.add('market-is-loading');root.setAttribute('aria-busy','true');
  root.innerHTML = `${appLoadingMarkup()}<section class="market-page" aria-live="off"><div class="container">
    <header class="market-page-heading"><div><p class="eyebrow">Practice market</p><h1>Bidayaat Market</h1><p>Follow companies, read the news, and manage your investments.</p></div><div class="market-header-actions"><button class="btn btn-outline" data-market-action="news"><span class="news-prefix">Company </span>News</button><details class="market-options" ${matchMedia('(max-width:760px)').matches?'':'open'}><summary>Options</summary><button class="btn btn-quiet" data-market-action="reset">Reset market</button></details></div></header>
    <section class="market-pulse" aria-label="Market snapshot">
      <div class="market-snapshot-tile"><span class="snapshot-label">Market index</span><strong class="snapshot-value" data-market-index></strong><small class="snapshot-caption">Bidayaat 20 · starts at 100</small></div>
      <div class="market-snapshot-tile"><span class="snapshot-label">Companies moving</span><div class="snapshot-value market-breadth-values" data-market-breadth aria-label="Company price directions"><div><b data-market-up>0</b><small>Up</small></div><div><b data-market-down>0</b><small>Down</small></div><div><b data-market-flat>20</b><small>Flat</small></div></div><small class="snapshot-caption">Compared with their starting prices</small></div>
      <div class="market-snapshot-tile"><span class="snapshot-label">Trading conditions</span><strong class="snapshot-value market-condition-value">Automatic</strong><small class="snapshot-caption" data-market-regime></small></div>
      <div class="market-snapshot-tile"><span class="snapshot-label">Market time</span><strong class="snapshot-value" data-market-clock></strong><small class="snapshot-caption" data-market-day></small></div>
    </section><div class="market-account" role="group" aria-label="Virtual portfolio summary">
      <div class="market-cash-card"><span>Available cash</span><strong><span data-market-cash>${money(state.cash)}</span><small> QAR</small></strong></div>
      <div><span>Portfolio value</span><strong><span data-market-value>${money(portfolioValue(state))}</span><small> QAR</small></strong></div>
      <div><span>Total profit / loss</span><strong data-market-profit>${signedMoney(portfolioValue(state) - (state.startingCash||MARKET_START_CASH))} QAR</strong></div>
    </div>
    <div class="market-reset-notice" data-reset-notice role="status" hidden><span data-reset-status>Market restarted</span><button class="market-undo-link" data-market-action="undo-reset" aria-label="Restore previous market">Restore<span> previous market</span></button></div>
    <p class="market-learning-rewards">Earn <strong>500 QAR</strong> once per case in each market round. Reset the market to earn again by completing the cases in a new round. <button class="market-text-button" data-action="path">Go to practice</button></p>
    <details class="lesson-detail market-how-to"><summary>How to use this market</summary><p>Start with a company, read its updates, choose how many shares to buy, then follow the outcome. Everything here uses virtual QAR.</p><ol><li><strong>Read the market snapshot.</strong> The market index tracks the average company-price change from a starting value of 100. Companies moving counts stocks above, below or unchanged from their starting prices. These are session comparisons, not just the last candle.</li><li><strong>Find and select a company.</strong> Search by name or symbol. Selecting a row opens its business description, price, percentage change and latest update. The selected company keeps a thin outline. Every price and order amount is in QAR.</li><li><strong>Understand the company figures.</strong> Bid is the price used when you sell; ask is used when you buy. High/low show the highest and lowest simulated prices recorded in the session. Shares traded is cumulative activity, not your holdings. Model earnings per share and P/E are illustrative business inputs; open Understand these numbers for definitions. A low P/E alone does not make a stock a good investment.</li><li><strong>Explore candles, lines and volume.</strong> Choose Candles or Line and a 30m, 90m or 3h window. A candle shows one simulated minute’s opening, highest, lowest and closing prices. The line follows closing prices. The small bars below represent trading volume. The vertical scale shows QAR and adjusts to the displayed prices.</li><li><strong>Read the story behind a move.</strong> Click any chart point, select a recent sharp move, or open Browse every move and choose a minute. The explanation shows the price change, simulation time, story and signed model pressures. These pressures are shown before compounding and rounding. Read matching Company News opens that same saved update. Older points without a saved cause say so.</li><li><strong>Pause and use the keyboard.</strong> Inspecting a point pauses the chart. Resume chart returns to live plotting. Quotes, portfolio values and orders remain active while the chart is paused, so its historical price can differ from the current quote. With the chart focused, left/right arrows move between points; Enter opens an explanation and Escape closes it.</li><li><strong>Explore Company news.</strong> News includes company announcements and the trading updates shown on candles. News for lets you choose a company or all companies. The open list stays still while you read; Show latest updates refreshes it. View company opens that stock. News can help explain a move but cannot guarantee its next direction.</li><li><strong>Use Look ahead as a learning aid.</strong> In Company news, choose Look ahead, then Next hour, 1–3 hours or 3–5 hours. The windows show different scheduled events, their countdowns, direction and event effect. One real second advances one market minute, so one market hour takes one real minute. Prices still move between events. Review buying or selling opens the company and prepares the order side; it does not place a trade. These events are scripted, not real forecasts.</li><li><strong>Choose Buy or Sell and set shares.</strong> Enter a whole number of shares, with a minimum of one. In Sell, the quantity stops at the number you own. If you own no shares, selling is disabled. The estimate and per-share quote update as prices change. Buys use the current ask and sells use the current bid. The spread between them is a trading cost. You need enough available cash to buy and enough owned shares to sell. Invalid orders leave the portfolio unchanged.</li><li><strong>Submit and confirm the order.</strong> The Buy or Sell button names the selected stock. Review the quantity and estimated total. Choose Cancel or press Escape to leave the review. Confirm order submits once. The confirmation holds its displayed price for up to 60 seconds. If it expires, review and confirm a fresh price. Check the receipt for the executed quantity, price and total. This market uses whole shares and does not offer borrowing or short selling.</li><li><strong>Track cash, value and profit.</strong> Available cash is what you can spend. Total value is cash plus the current value of held shares. Total profit/loss compares that value with your starting balance and learning credits, so earning a case reward does not look like a trading gain. Your holdings shows quantity, average purchase cost, current value and unrealized profit/loss. Selling realizes a gain or loss, shown beneath holdings. Trade history shows your latest 100 completed orders. Select a holding’s company name to return to its chart.</li><li><strong>Read the changing market.</strong> The wider market direction and volatility shift automatically as you practise. The snapshot shows the current condition and simulation clock; individual stocks, sector trends and scheduled events can still move against the wider market. The clock shows the current time in Doha, Qatar. News and recorded chart moves also use Qatar timestamps. Look ahead countdowns use the accelerated simulation clock described above.</li><li><strong>Reset, restore and return later.</strong> Reset market asks for confirmation, then starts a new round with 10,000 QAR, new prices and news, no holdings or trades, and Automatic conditions. Use Restore under the summary within 60 seconds and before your next trade. Lessons and classrooms stay saved. Each case study earns 500 QAR once per market round. Redoing a case in the same round is for practice and earns no extra cash. A market reset starts at 10,000 QAR and opens a new reward round. Complete cases again to earn their rewards in that round; old completions are not paid automatically. Your portfolio follows your verified account. The watchlist stays on this device. Older device portfolios are available for download in Settings if present.</li><li><strong>Know what is simulated.</strong> About this market lists the starting references. Some starting prices use dated market snapshots converted to QAR; others are fictional baselines. Company names, ongoing prices, news, trading and earnings inputs belong to the simulation. The market keeps creating updates and scenarios. None of the practice balance can be deposited, withdrawn or redeemed for real money.</li></ol></details>
    <div class="market-workspace">
      <section class="mobile-market-chart" aria-label="Company chart">
        <header><div><label class="chart-picker"><select data-chart-company aria-label="Chart company">${state.companies.map(c=>`<option value="${c.symbol}">${esc(c.name)}</option>`).join('')}</select></label><span data-mobile-market-symbol></span></div><div><strong data-mobile-market-price></strong><span data-mobile-market-change></span></div></header>
        <svg viewBox="0 0 320 112" preserveAspectRatio="none" role="img" aria-label="Recent simulated company price chart"><path class="mobile-market-grid" d="M4 20H316M4 56H316M4 92H316"/><path data-mobile-market-line/><circle data-last-point r="4" fill="currentColor"/></svg>
        <div class="price-scale"><span data-price-start></span><span>Now</span></div>
        <footer><span data-price-range></span><button type="button" data-market-action="company" data-mobile-market-open aria-label="Open company and trade">View &amp; trade →</button></footer>
      </section>
      <section class="panel market-watch"><h2>Companies <span data-company-count></span></h2><div class="field market-search"><input id="market-search" aria-label="Find a company" type="search" placeholder="Search" autocomplete="off"></div><div class="market-search-empty" data-market-search-empty hidden><p data-empty-label></p><button type="button" class="btn btn-outline" data-market-action="clear-filter">Show all companies</button></div><div class="market-watch-list" role="group" aria-label="Choose a fictional company">${state.companies.map(company => `<button class="market-watch-row" data-market-action="company" data-symbol="${company.symbol}" aria-pressed="${company.symbol === selected}"><span><strong>${esc(company.name)}</strong><small>${company.symbol} · ${esc(company.sector)}</small></span><span class="market-watch-quote"><strong data-price="${company.symbol}">${money(company.price)}</strong><small data-change="${company.symbol}">0.00%</small></span></button>`).join('')}</div></section>
      <section id="market-trading" class="panel market-trading" aria-label="Selected company and order">
        <header class="market-company-heading"><div><p class="eyebrow" data-market-sector></p><h2 data-market-name></h2></div><div><strong data-market-selected-price></strong><span data-market-selected-change></span></div></header>
        <details class="market-context" ${matchMedia('(max-width:760px)').matches?'':'open'}><summary>Company profile and latest news</summary><p class="market-company-about" data-market-about></p><article class="market-latest-news"><span>Latest company update</span><strong data-market-company-news></strong></article></details>
        <div class="market-chart-controls"><div role="group" aria-label="Chart type"><button type="button" data-market-action="chart-mode" data-mode="candles" aria-pressed="false">Candles</button><button type="button" data-market-action="chart-mode" data-mode="line" aria-pressed="true">Line</button></div><div role="group" aria-label="Chart window"><button type="button" data-market-action="chart-range" data-range="30" aria-pressed="false">30m</button><button type="button" data-market-action="chart-range" data-range="90" aria-pressed="true">90m</button><button type="button" data-market-action="chart-range" data-range="180" aria-pressed="false">3h</button><button type="button" data-market-action="pause-chart" aria-pressed="false">Pause chart</button></div></div><button type="button" class="expand-price-chart" aria-haspopup="dialog">Enlarge chart ↗</button><dialog class="price-viewer" aria-labelledby="viewer-title"><header><strong id="viewer-title"></strong><button type="button" data-close-viewer autofocus>Close</button></header></dialog><div class="market-chart-inspection"><div class="market-price-chart"><div class="market-y-axis" aria-hidden="true"><span data-market-y="0"></span><span data-market-y="1"></span><span data-market-y="2"></span><span data-market-y="3"></span></div><svg viewBox="0 0 800 240" preserveAspectRatio="none" role="button" tabindex="0" data-inspect-chart aria-label="Explore price moves. Click a point, or use left and right arrow keys then Enter to explain a move."><path d="M10 10H790 M10 68.33H790 M10 126.67H790 M10 185H790" class="market-grid"/><path class="simulated-price-line" data-market-line/><g data-market-candles></g><circle class="simulated-price-dot" data-market-dot r="4"/><line data-move-marker x1="10" x2="10" y1="10" y2="232" stroke="currentColor" stroke-dasharray="4 4" visibility="hidden"/></svg><div class="market-price-range"><span data-market-chart-start>Earlier</span><span data-market-range></span><span>Now</span></div></div>
        <aside class="market-move-card" data-move-card aria-labelledby="market-move-title" aria-live="polite" hidden><header><span class="eyebrow">Behind the move</span><button type="button" class="market-move-close" data-market-action="close-move" aria-label="Close move explanation">×</button></header><h3 id="market-move-title"></h3><p class="market-move-price" data-move-price></p><strong data-move-cause></strong><p data-move-detail></p><div data-move-drivers></div><button type="button" class="btn btn-outline btn-small" data-market-action="move-news">Read matching Company News</button><small>Model pressures shown before compounding and rounding. Several forces can affect a price at once.</small></aside></div><details class="market-more-data" open><summary>More price details</summary><div class="market-recent-moves"><span>Explore recent moves</span><div data-recent-moves></div><details class="market-all-moves"><summary>Browse every move in this chart</summary><label for="market-move-select">Choose a minute</label><select id="market-move-select" data-move-select></select></details></div><div class="market-quote-details"><div><span>Sell price · bid</span><strong data-market-bid></strong></div><div><span>Buy price · ask</span><strong data-market-ask></strong></div><div><span>High / low</span><strong data-market-highlow></strong></div><div><span>Shares traded</span><strong data-market-volume></strong></div></div><p class="market-chart-help">Click any point on the chart to explore. Candles show open, high, low, and close for each simulated minute. Volume bars sit below. <span data-market-chart-status></span></p><div class="market-company-facts"><div><span>Model earnings / share</span><strong data-market-eps></strong></div><div><span>Model P/E</span><strong data-market-pe></strong></div><div><span>Your shares</span><strong data-market-owned></strong></div></div>
        <details class="market-number-help"><summary>Understand these numbers</summary><p>Earnings per share is annual profit divided by the number of shares. Price / earnings compares today’s share price with that profit per share. These earnings are illustrative inputs for the parody company, not the real company’s reported figures; a lower ratio alone cannot establish a better investment.</p></details></details>
        <form class="market-order" data-market-order>
          <p class="mobile-only order-balance"></p><div class="market-order-tabs" role="group" aria-label="Order type"><button type="button" data-market-action="side" data-side="buy" aria-pressed="true">Buy</button><button type="button" data-market-action="side" data-side="sell" aria-pressed="false">Sell</button></div>
          <div class="market-order-fields"><div class="field"><div class="market-shares-entry"><input aria-label="Number of shares" id="market-quantity" name="quantity" type="number" min="1" step="1" value="1" required inputmode="numeric"><span aria-hidden="true">shares</span></div></div><div class="market-estimate"><span data-market-estimate-label>Estimated cost</span><strong data-market-estimate></strong></div></div><p class="market-order-quote" data-market-order-quote></p>
          <p class="spread-note">Buy at the ask and sell at the bid. The gap is the spread. No separate fee.</p><p hidden data-order-limit role="status"></p><p class="market-order-message" data-market-message role="status"></p>
          <button class="btn btn-primary btn-block" type="submit" data-market-submit>Buy shares</button>
        </form>
      </section>
    </div>
    <section class="panel market-portfolio"><h2>Your holdings</h2><div data-market-holdings></div></section>
    <details class="lesson-detail market-reference-help"><summary>About this market</summary><p>Practice prices use either a dated market reference converted to QAR or a fictional starting price. Trading, company updates, and earnings inputs are simulated.</p><div data-market-references></div></details><details class="lesson-detail market-trade-history"><summary>Trade history</summary><div data-market-trades></div></details>
    <dialog class="trade-confirm" aria-labelledby="review-trade"><h2 id="review-trade">Review order</h2><p data-confirm-copy></p><form method="dialog"><button class="btn" value="cancel">Cancel</button><button class="btn btn-primary" value="yes" data-confirm-order>Confirm order</button></form></dialog>
    <dialog class="market-news-dialog" aria-labelledby="market-news-title"><header><div><p class="eyebrow">Fictional company updates</p><h2 id="market-news-title">Company news</h2></div><button class="btn btn-outline btn-small" data-market-action="close-news">Close</button></header><div class="market-news-tabs" role="group" aria-label="Company news view"><button class="btn btn-small btn-outline" data-market-action="news-tab" data-tab="latest" aria-pressed="true">Latest news</button><button class="btn btn-small btn-quiet" data-market-action="news-tab" data-tab="future" aria-pressed="false">Look ahead</button></div><section data-news-latest><label class="market-news-filter-label" for="market-news-company">News for</label><select id="market-news-company" data-market-news-filter><option value="all">All companies</option>${state.companies.map(c=>`<option value="${c.symbol}" ${c.symbol===newsFilter?'selected':''}>${esc(c.name)}</option>`).join('')}</select><p class="market-news-intro">Company announcements and the same trading updates shown behind each chart move.</p><button class="btn btn-outline btn-small market-news-refresh" data-market-action="refresh-news">Show latest updates</button><article class="market-latest-news market-live-news"><span>Latest update · live</span><strong data-market-live-headline></strong></article><div data-market-news></div></section><section data-news-future hidden><div class="future-intro"><p class="eyebrow">Learning aid · scripted future</p><h3>See the next moves.</h3><p>See scheduled rises and drops before they happen. Review a company to decide what to buy, hold, or sell.</p><small>A scripted learning aid. Real market moves remain uncertain.</small></div><div class="market-future-horizons" role="group" aria-label="Look-ahead window"><button class="btn btn-small btn-outline" data-market-action="future-window" data-hours="1" aria-pressed="true">Next hour</button><button class="btn btn-small btn-quiet" data-market-action="future-window" data-hours="3" aria-pressed="false">1–3 hours</button><button class="btn btn-small btn-quiet" data-market-action="future-window" data-hours="5" aria-pressed="false">3–5 hours</button></div><p class="future-time-help">1 market hour = 1 minute here. Prices still move between events.</p><h4 class="future-window-title" data-future-window-title>Events in the next market hour</h4><div data-market-future></div></section></dialog><dialog class="market-reset-dialog" aria-labelledby="market-reset-title"><p class="eyebrow">A fresh practice round</p><h2 id="market-reset-title">Start again with 10,000 QAR?</h2><p>Your current shares and trades will clear. Prices, news, and the market clock start fresh, with Automatic conditions.</p><p class="fine">Your lesson progress and classrooms stay saved. Completed cases can earn again only after you redo them in this new round. Restore within 60 seconds, before your next trade.</p><p class="spread-note">Buy at the ask and sell at the bid. The gap is the spread. No separate fee.</p><p class="market-order-message" data-reset-error role="alert"></p><div class="market-reset-actions"><button class="btn btn-outline" data-market-action="cancel-reset">Cancel</button><button class="btn btn-primary" data-market-action="confirm-reset">Start fresh</button></div></dialog>
  </div></section>`;

  const find = selector => root.querySelector(selector);
  const phoneLayout=matchMedia('(max-width:760px)');
  const syncMoreDetails=()=>{
    find('.market-more-data').open=false;
    if(!phoneLayout.matches)closeSheet();
  };
  phoneLayout.addEventListener('change',syncMoreDetails);
  const message = find('[data-market-message]');
  const dialog = find('.market-news-dialog');
  const resetDialog=find('.market-reset-dialog');
  const orderDialog=find('.trade-confirm');
  const quantity = find('#market-quantity');

  const page=find('.market-page'), workspace=find('.market-workspace'),ticket=find('.market-order');
  page.dataset.view='market';
  const summary=find('.market-account');
  summary.insertAdjacentHTML('beforeend','<div><span>Market index</span><strong data-summary-index></strong></div>');
  summary.after(find('[data-reset-notice]'));
  summary.insertAdjacentHTML('afterend','<p hidden role="alert" class="market-connection"><span></span> <button type="button" class="market-text-button" data-market-action="retry">Retry now</button></p><nav class="desk-tabs" aria-label="Market views"><button data-view="market">Market</button><button data-view="portfolio">Portfolio</button><button data-view="orders">Orders</button></nav>');
  const options=find('.market-options');
  options.open=false;
  options.querySelector('summary').textContent='Settings';
  options.append(find('.market-pulse'),find('.market-learning-rewards'),find('.market-how-to'),find('.market-reference-help'));
  options.insertAdjacentHTML('beforeend','<p data-rates></p><small>Restore within 60 seconds, before your next trade.</small>');
  readMarketSnapshot(key).then(raw=>{
    if(raw&&!disposed){
      const download=document.createElement('a');
      download.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
      download.download='previous-practice-market.json';download.textContent='Download previous device portfolio';
      options.append(download);
    }
  }).catch(()=>{});
  find('.market-watch h2').insertAdjacentHTML('afterend','<select class="watch-filter" aria-label="Company filter"><option value="all">All</option><option value="saved">Watchlist</option><option value="owned">Holdings</option><option value="moves">Movers</option></select>');
  let stars=new Set();
  try{stars=new Set(JSON.parse(localStorage.getItem(key+'-stars')||'[]'));}catch{}
  const trading=find('.market-trading');
  const viewer=find('.price-viewer'),expand=find('.expand-price-chart');
  const controls=find('.market-chart-controls'),inspection=find('.market-chart-inspection');
  expand.onclick=()=>{
    find('#viewer-title').textContent=find('[data-market-name]').textContent+' · QAR';
    viewer.append(controls,inspection);
    viewer.showModal();
    viewer.scrollTop=0;
  };
  find('[data-close-viewer]').onclick=()=>viewer.close();
  viewer.onclose=()=>{
    expand.before(controls);
    viewer.after(inspection);
    if(!disposed&&!dialog.open)expand.focus({preventScroll:true});
  };
  const picker=find('[data-chart-company]');
  picker.onchange=()=>{
    selected=picker.value;
    resetCompanyChart();
    update();
  };
  function resetCompanyChart(){
    frozenChart=false;
    const pause=find('[data-market-action="pause-chart"]');
    pause.textContent='Pause chart';
    pause.setAttribute('aria-pressed','false');
    find('[data-move-card]').hidden=true;
    find('[data-move-marker]').setAttribute('visibility','hidden');
    newsFilter=selected;
    find('[data-market-news-filter]').value=selected;
  }
  trading.insertAdjacentHTML('afterbegin','<div class="detail-tools"><button class="back-list" data-view="market">← Companies</button><button class="watch-toggle" data-market-action="star"></button></div>');
  find('.market-chart-inspection').insertAdjacentHTML('afterend','<details class="chart-guide"><summary>How to read this chart</summary><p>Line shows the last price in each interval. A candle shows where the price opened and closed. Its thin ends mark the highest and lowest prices.</p><p>Switch time windows to see whether a sharp move is part of a longer trend. Check the company news before you trade.</p></details>');
  find('.chart-guide').insertAdjacentHTML('beforeend','<h3>What moved this price?</h3><p data-price-context></p><p>Each simulation tick can also include ordinary price fluctuations. A headline alone cannot predict the next move.</p>');
  trading.append(find('.market-context'),find('.market-more-data'),find('.market-number-help'));
  trading.insertAdjacentHTML('beforeend','<div class="trade-dock"><button class="btn btn-primary" data-ticket="buy">Buy</button><button class="btn btn-outline" data-ticket="sell">Sell</button></div>');
  workspace.append(ticket);
  ticket.insertAdjacentHTML('afterbegin','<h2 data-ticket-heading></h2>');
  page.insertAdjacentHTML('beforeend','<dialog class="trade-sheet" aria-label="Trade shares"><button class="btn btn-quiet" data-dismiss>Close</button></dialog>');
  const sheet=find('.trade-sheet');
  function closeSheet(){if(sheet.open)sheet.close();workspace.append(ticket);}
  sheet.onclose=()=>workspace.append(ticket);
  find('[data-dismiss]').onclick=closeSheet;
  const historyPanel=find('.market-trade-history');
  historyPanel.open=false;
  find('.market-portfolio h2').insertAdjacentHTML('afterend','<p data-allocation></p><details class="explain-market" data-breakdown><summary>Allocation and returns</summary><div data-weights></div><h3>What changed my balance?</h3><p data-driver></p><p data-sector></p><p data-benchmark></p><p data-concentration></p><p data-last-trade></p></details>');
  function updatePriceContext(){
    const item=companyMarketNews(state,selected)[0];
    const context=find('[data-price-context]');
    const text=item?`${selected} · ${qatarTimestamp(item.time)} · ${item.headline}. ${item.body||''}`:'No company update has been recorded yet. Select a point on the graph to inspect that interval.';
    if(context.textContent!==text)context.textContent=text;
  }
  find('.chart-guide').ontoggle=()=>{if(find('.chart-guide').open)updatePriceContext();};
  let returnView='market', returnY=0, returnButton;
  function switchView(view){
    page.dataset.view=view;
    for(const tab of page.querySelectorAll('.desk-tabs button'))tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
    historyPanel.open=view==='orders';
  }
  switchView('market');
  function filterWatch(){
    const filter=find('.watch-filter').value,query=find('#market-search').value.toLowerCase().trim();
    const ranked=[...state.companies].sort((a,b)=>Math.abs(b.price/b.open-1)-Math.abs(a.price/a.open-1));
    let count=0;
    for(const row of root.querySelectorAll('.market-watch-row')){
      const symbol=row.dataset.symbol,index=ranked.findIndex(c=>c.symbol===symbol);
      const visible=(filter==='all'||(filter==='saved'&&stars.has(symbol))||(filter==='owned'&&state.holdings[symbol]?.quantity>0)||(filter==='moves'&&index<5))&&row.firstElementChild.textContent.toLowerCase().includes(query);
      row.hidden=!visible;row.style.order=filter==='moves'?String(index):'0';
      if(visible)count++;
    }
    find('[data-market-search-empty]').hidden=count!==0;
    const counter=find('[data-company-count]');
    const label=count===state.companies.length?String(count):count+' of '+state.companies.length;
    if(counter.textContent!==label)counter.textContent=label;
    if(!count)find('[data-empty-label]').textContent=query?'No companies match this search.':filter==='saved'?'Open a company and tap + Watch to save it.':'Your holdings will appear here after your first purchase.';
  }
  find('.watch-filter').onchange=filterWatch;
  syncMoreDetails();

  function update() {
    if (disposed) return;
    hasBackup=undoUntil>Date.now();
    find('[data-reset-notice]').hidden=!hasBackup;
    const company = state.companies.find(item => item.symbol === selected);
    const value = portfolioValue(state);
    find('[data-market-cash]').textContent = money(state.cash);
    find('.order-balance').textContent='Cash '+money(state.cash)+' QAR · '+(state.holdings[selected]?.quantity||0)+(state.holdings[selected]?.quantity===1?' share owned':' shares owned');
    find('[data-market-value]').textContent = money(value);
    find('[data-ticket-heading]').textContent=company.name+' · '+selected;
    const basis=state.startingCash||MARKET_START_CASH;
    const parts=breakdown(state);
    find('[data-allocation]').textContent=`Return ${((value/basis-1)*100).toFixed(2)}% · Realised ${signedMoney(parts.realized)} QAR · Open ${signedMoney(parts.open)} QAR`;
    const weights=find('[data-weights]');
    const html=parts.weights.map(w=>`<div class="allocation-row"><span>${esc(w.symbol)}</span><progress aria-label="${esc(w.symbol)} allocation" value="${w.pct}" max="100"></progress><span>${w.pct.toFixed(1)}%</span></div>`).join('');
    if(weights.dataset.key!==html){weights.innerHTML=html;weights.dataset.key=html;}
    const lesson=portfolioLesson(state);
    find('[data-driver]').textContent=lesson.driver&&lesson.driver.gain
      ?lesson.driver.symbol+' accounts for your largest open gain or loss by amount ('+signedMoney(lesson.driver.gain)+' QAR). This compares current value with what you paid for the remaining shares.'
      :'Open gains and losses measure changes in shares you still own. Selling converts them to realised gains or losses.';
    find('[data-sector]').textContent=lesson.invested
      ?lesson.sector+' represents '+lesson.sectorShare.toFixed(1)+'% of invested money. Cash makes up '+lesson.cashPct.toFixed(1)+'% of your whole portfolio.'
      :'Cash is unaffected by share price movements.';
    const top=parts.weights[0],last=state.trades[0];
    find('[data-concentration]').textContent=top.symbol==='Cash'?'All your value is in cash.':`${top.symbol} is your largest holding. If its price fell 10% with everything else unchanged, your portfolio would fall about ${(top.pct/10).toFixed(2)}%. A loss on shares you still own is an open loss. Selling makes it realised.`;
    find('[data-last-trade]').textContent=!last?'Your last trade will appear here.':last.side==='sell'?`Last sale · ${last.symbol} realised ${signedMoney(last.realized)} QAR compared with the cost of those shares.`:`Last purchase · ${last.quantity} × ${money(last.price)} QAR for ${last.symbol}. Compare the bid with your purchase price to understand the spread.`;
    if(find('.chart-guide').open)updatePriceContext();
    find('.watch-toggle').textContent=stars.has(selected)?'✓ Watching':'+ Watch';
    find('[data-rates]').textContent='Simulated rate '+state.interestRatePercent+'%';
    find('[data-reset-status]').textContent='Market restarted · '+Math.max(0,Math.ceil((undoUntil-Date.now())/1000))+'s';
    filterWatch();
    const advancing=state.companies.filter(c=>c.price>c.open).length;
    const declining=state.companies.filter(c=>c.price<c.open).length;
    const flat=state.companies.length-advancing-declining;
    const index=state.companies.reduce((sum,c)=>sum+c.price/c.open,0)/state.companies.length*100;
    find('[data-benchmark]').textContent='The market moved '+(index-100).toFixed(2)+'% from opening prices. Each company has equal weight in this comparison. Your exposure depends on how much you invested and when.';
    find('[data-summary-index]').textContent=find('[data-market-index]').textContent=index.toFixed(2);
    find('[data-market-up]').textContent=advancing;find('[data-market-down]').textContent=declining;find('[data-market-flat]').textContent=flat;find('[data-market-breadth]').setAttribute('aria-label',`${advancing} up, ${declining} down, ${flat} flat`);
    find('[data-market-regime]').textContent='Now: '+marketRegime(state)+' · changes automatically';
    const clockNow=Date.now();
    find('[data-market-clock]').textContent=qatarTime(clockNow);
    find('[data-market-day]').textContent=`${qatarDate(clockNow)} · Doha, Qatar`;
    const profit = find('[data-market-profit]');
    profit.textContent = `${signedMoney(value - (state.startingCash||MARKET_START_CASH))} QAR`;
    profit.dataset.direction = value >= (state.startingCash||MARKET_START_CASH) ? 'up' : 'down';
    for (const item of state.companies) {
      const priceCell=find(`[data-price="${item.symbol}"]`);
      const row=priceCell.closest('[data-symbol]');
      if(row&&row.getAttribute('aria-pressed')!==String(selected===item.symbol))row.setAttribute('aria-pressed',String(selected===item.symbol));
      if(previousQuotes[item.symbol]===item.price){delete priceCell.dataset.flash;continue;}
      priceCell.textContent=money(item.price);
      if(previousQuotes[item.symbol]!==item.price){priceCell.dataset.flash=item.price>previousQuotes[item.symbol]?'up':'down';previousQuotes[item.symbol]=item.price;}else delete priceCell.dataset.flash;
      const change = (item.price / item.open - 1) * 100;
      const quote = find(`[data-change="${item.symbol}"]`);
      quote.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
      quote.dataset.direction = change >= 0 ? 'up' : 'down';

    }
    find('[data-market-sector]').textContent = `${company.symbol} · ${company.sector}`;
    find('[data-market-name]').textContent = company.name;
    find('[data-market-about]').textContent = company.about;
    find('[data-market-company-news]').textContent=companyMarketNews(state,company.symbol)[0]?.headline||'No new announcement. Watch the market and company news.';
    find('[data-market-selected-price]').textContent = `${money(company.price)} QAR`;
    const change = (company.price / company.open - 1) * 100;
    const selectedChange = find('[data-market-selected-change]');
    selectedChange.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}% since this market began`;
    selectedChange.dataset.direction = change >= 0 ? 'up' : 'down';
    if(picker.value!==selected)picker.value=selected;
    find('[data-mobile-market-symbol]').textContent=company.symbol+' · '+company.sector;
    find('[data-mobile-market-price]').textContent=money(company.price)+' QAR';
    const mobileChange=find('[data-mobile-market-change]');
    mobileChange.textContent=(change>=0?'+':'')+change.toFixed(2)+'% since open';
    mobileChange.dataset.direction=change>=0?'up':'down';
    find('[data-mobile-market-open]').dataset.symbol=company.symbol;
    const mobileHistory=company.history.slice(-30);
    const mobileLow=Math.min(...mobileHistory),mobileHigh=Math.max(...mobileHistory);
    const mobileSpan=Math.max(1,mobileHigh-mobileLow);
    const minutes=mobileHistory.length-1;
    find('[data-price-start]').textContent=minutes+'m ago';
    find('[data-price-range]').textContent='Low '+money(mobileLow)+' · High '+money(mobileHigh);
    find('.mobile-market-chart svg').setAttribute('aria-label',company.name+' over '+minutes+' simulated minutes, from '+money(mobileHistory[0])+' to '+money(company.price)+' QAR');
    const end=find('[data-last-point]');
    end.setAttribute('cx',minutes?316:4);
    end.setAttribute('cy',8+(mobileHigh-company.price)/mobileSpan*92);
    find('[data-mobile-market-line]').setAttribute('d',mobileHistory.map((price,index)=>{
      const x=4+index/Math.max(1,mobileHistory.length-1)*312;
      const y=8+(mobileHigh-price)/mobileSpan*92;
      return (index?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
    }).join(' '));
    find('[data-market-eps]').textContent = `${money(company.eps)} QAR`;
    find('[data-market-pe]').textContent = `${(company.price / company.eps).toFixed(1)}×`;
    const owned=state.holdings[selected]?.quantity||0;
    find('[data-market-owned]').textContent=owned;
    quantity.disabled=side==='sell'&&!owned;
    quantity.min=side==='sell'&&!owned?'0':'1';
    if(side==='sell'){quantity.max=String(owned);quantity.value=limitSellQuantity(quantity.value,owned);}
    else{quantity.removeAttribute('max');if(quantity.value!==''&&Number(quantity.value)<1)quantity.value='1';}
    find('[data-market-bid]').textContent=`${money(company.bid)} QAR`;
    find('[data-market-ask]').textContent=`${money(company.ask)} QAR`;
    find('[data-market-highlow]').textContent=`${money(company.high)} / ${money(company.low)}`;
    find('[data-market-volume]').textContent=volumeFormat.format(company.volume);
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===chartMode)));
    root.querySelectorAll('[data-range]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.range)===chartRange)));
    find('[data-market-chart-status]').textContent=frozenChart?'Chart paused; quotes and orders remain active.':'';
    const chartKey=[epoch,selected,state.tick,chartMode,chartRange].join(':');
    if(!frozenChart&&chartKey!==lastChart) {
      lastChart=chartKey;
      const bars=company.candles.slice(-chartRange), history=bars.map(b=>b.close);
      renderedBars=structuredClone(bars);
      const significant=bars.map((b,i)=>({i,change:(b.close/b.open-1)*100})).filter(b=>Math.abs(b.change)>=1).sort((a,b)=>b.i-a.i).slice(0,6);
      find('[data-move-select]').innerHTML='<option value="">Select a move</option>'+bars.map((b,i)=>{const change=(b.close/b.open-1)*100;return `<option value="${i}">${bars.length-1-i}m ago · ${change>=0?'+':''}${change.toFixed(2)}%${b.move?.scheduled?' · '+esc(b.move.title):''}</option>`;}).reverse().join('');
      find('[data-recent-moves]').innerHTML=(significant.length?significant:[{i:bars.length-1,change:(bars.at(-1).close/bars.at(-1).open-1)*100}]).map(b=>`<button type="button" data-market-action="inspect-move" data-index="${b.i}">${b.change<0?'↓':'↑'} ${Math.abs(b.change).toFixed(1)}% <small>${bars.length-1-b.i}m ago</small></button>`).join('');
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
    find('[data-market-estimate]').textContent = Number.isSafeInteger(amount) && amount > 0 ? `${money(amount)} QAR` : 'Not available';
    find('[data-market-order-quote]').textContent=`${side==='sell'?`You own ${owned} ${owned===1?'share':'shares'}. `:''}Current ${side==='buy'?'buy price':'sell price'}: ${money(side==='buy'?company.ask:company.bid)} QAR per share. Confirming holds this displayed price for up to 60 seconds.`;
    find('[data-market-submit]').textContent = `${side === 'buy' ? 'Buy' : 'Sell'} ${company.symbol} shares`;
    const tooExpensive=side==='buy'&&amount>state.cash;
    const hint=find('[data-order-limit]');
    const unavailable=tooExpensive||(side==='sell'&&!owned);
    hint.hidden=!unavailable||Boolean(message.textContent);
    if(!hint.hidden)hint.textContent=tooExpensive?'Insufficient cash. You can buy up to '+Math.floor(state.cash/company.ask)+' shares.':'You don’t own any '+selected+' shares to sell.';
    find('[data-market-submit]').disabled = busy||revision<0||unavailable||!quantity.validity.valid;
    root.querySelectorAll('[data-side]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.side === side)));
    find('[data-market-live-headline]').textContent=state.news[0]?`${state.news[0].company} · ${state.news[0].headline}`:'Waiting for company news.';
    const futureEvents=futureWindowEvents(state,futureHours),futureId=futureHours+':'+futureEvents.map(e=>e.id).join(',')+':'+JSON.stringify(state.holdings);
    find('[data-future-window-title]').textContent=futureWindowLabel(futureHours);
    if(lastFuture!==futureId){lastFuture=futureId;find('[data-market-future]').innerHTML=renderFutureEvents(state,futureHours);}
    for(const event of futureEvents){const countdown=find(`[data-future-countdown="${event.id}"]`);if(countdown)countdown.textContent='In '+countdownLabel(event.tick-state.tick)+' market time';}
    root.querySelectorAll('[data-future-current]').forEach(node=>{const c=state.companies.find(c=>c.symbol===node.dataset.futureCurrent);node.textContent='Now '+money(c.price)+' QAR';});
    const newsItems=companyMarketNews(state,newsFilter);
    const newsId = newsFilter+':'+newsItems.map(item => item.id).join(',');
    const newsRefresh=find('[data-market-action="refresh-news"]');
    newsRefresh.textContent=lastNews!==newsId?'Show latest updates':'You’re up to date';
    if (lastNews !== newsId && !dialog.open) {
      lastNews = newsId;
      find('[data-market-news]').innerHTML = newsItems.map(item => `<article class="market-news-story" data-news-id="${esc(item.id)}"><p>${esc(item.company)} · ${qatarTimestamp(item.time)}</p><h3>${esc(item.headline)}</h3><p class="market-news-why">Why it matters</p><p>${esc(item.body)}</p><button class="btn btn-outline btn-small" data-market-action="news-company" data-symbol="${item.symbol}">View ${esc(item.company)}</button></article>`).join('');
    }
    const holdingsId = JSON.stringify(state.holdings) + state.tick;
    if (lastHoldings !== holdingsId) {
      lastHoldings = holdingsId;
      const held = state.companies.filter(item => state.holdings[item.symbol]?.quantity > 0);
      find('[data-market-holdings]').innerHTML = held.length ? `<div class="market-table-wrap"><table class="market-holdings-table" role="table" aria-label="Your holdings"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Company</th><th role="columnheader" scope="col">Shares</th><th role="columnheader" scope="col">Average cost</th><th role="columnheader" scope="col">Value</th><th role="columnheader" scope="col">Profit / loss</th></tr></thead><tbody role="rowgroup">${held.map(item => {
        const holding = state.holdings[item.symbol];
        const pnl = holding.quantity * item.price - holding.cost;
        return `<tr role="row"><td role="cell" data-label="Company"><button class="market-holding-link" data-market-action="company" data-symbol="${item.symbol}">${esc(item.name)}</button></td><td role="cell" data-label="Shares">${holding.quantity}</td><td role="cell" data-label="Average cost (QAR)">${money(holding.cost / holding.quantity)}</td><td role="cell" data-label="Value (QAR)">${money(holding.quantity * item.price)}</td><td role="cell" data-label="Profit / loss (QAR)" data-direction="${pnl >= 0 ? 'up' : 'down'}">${signedMoney(pnl)}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="market-empty-holdings">No shares held. Your available cash is shown above. Select a company to place a practice order.</p>';
    }
    const tradeId = state.trades.map(item => item.id).join(',');
    if (lastTrades !== tradeId) {
      lastTrades = tradeId;
      find('[data-market-trades]').innerHTML = state.trades.length ? state.trades.map(trade => `<div class="market-trade-row"><strong>${trade.side === 'buy' ? 'Bought' : 'Sold'} ${trade.quantity} ${trade.symbol}</strong><span>${money(trade.price)} QAR / share</span><span>${money(trade.amount)} QAR</span></div>`).join('') : '<p>Your completed orders will appear here.</p>';
    }
  }

  async function transact(action='read',order={}){
    if(action==='read'&&pendingRead)return;
    if(action==='read')pendingRead=true;
    const snapshot=state;
    try{
      const start=performance.now();
      const response=await marketRequest(getToken(),{action,id:crypto.randomUUID(),epoch,tick:snapshot.tick,...order}).catch(error=>{track('marketRequestError');throw error;});
      track(action==='read'?'marketSnapshot':'marketCommand',performance.now()-start);
      if(disposed||response.market.revision<revision)return response;
      if(epoch!==undefined&&epoch!==response.epoch){
        frozenChart=false;lastHoldings='';lastTrades=null;previousQuotes={};lastNews='';lastFuture='';
      }
      state=mergeQuotes(snapshot,response);
      revision=state.revision;epoch=response.epoch;undoUntil=response.undoUntil;
      hasBackup=undoUntil>Date.now();
      if(['reset','restore'].includes(action)){resetView();lastChart='';lastTrades=null;lastHoldings='';previousQuotes={};}
      update();
      return response;
    }finally{if(action==='read')pendingRead=false;}
  }

  async function submit(event) {
    if (!event.target.matches('[data-market-order]')) return;
    event.preventDefault();
    if (busy || revision<0 || !quantity.reportValidity()) return;
    if(!find('.market-connection').hidden||message.dataset.pending==='true'){
      message.textContent='Waiting for current prices. Check Orders before submitting again.';refresh();return;
    }
    busy = true;
    const order = {symbol:selected, side, quantity:Number(quantity.value)};
    message.textContent = '';
    update();
    try {
      const projected=executeTrade(state,order);
      const impact=orderImpact(projected,order.symbol);
      const company=state.companies.find(c=>c.symbol===selected);
      const quoteTick=state.tick;
      const quote=side==='buy'?company.ask:company.bid;
      find('[data-confirm-copy]').textContent=`${side==='buy'?'Buy':'Sell'} ${order.quantity} × ${selected} at ${money(quote)} QAR per share. Total ${money(quote*order.quantity)} QAR. Estimated cash left ${money(impact.cash)} QAR. You would hold ${impact.count} ${impact.count===1?'share':'shares'} (${impact.pct.toFixed(1)}% of your portfolio). Bid–ask spread ${money(impact.spread)} QAR per share. Price held for up to 60 seconds. An expired quote requires a new confirmation.`;
      orderDialog.returnValue='';
      orderDialog.showModal();
      await new Promise(resolve=>orderDialog.addEventListener('close',resolve,{once:true}));
      if(disposed||orderDialog.returnValue!=='yes')return;
      message.textContent='Submitting order…';
      const {trade}=await transact('trade',{...order,quote,quoteTick});
      if(disposed)return;
      message.textContent = `${order.side === 'buy' ? 'Bought' : 'Sold'} ${order.quantity} ${order.symbol} at ${money(trade.price)} QAR per share. Total ${money(trade.amount)} QAR.`;
      message.dataset.error = 'false';
    } catch (error) {
      if(error.connectionLost){message.dataset.pending='true';retryAt=0;}
      message.textContent = error.message;
      message.dataset.error = 'true';
    } finally { busy = false;if(orderDialog.open)orderDialog.close();update(); }
  }

  function resetView(){newsTab='latest';futureHours=1;find('[data-news-latest]').hidden=false;find('[data-news-future]').hidden=true;root.querySelectorAll('[data-market-action="news-tab"]').forEach(b=>{const active=b.dataset.tab==='latest';b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});root.querySelectorAll('[data-market-action="future-window"]').forEach(b=>{const active=b.dataset.hours==='1';b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});selected='MVID';chartMode='candles';chartRange=90;frozenChart=false;side='buy';previousQuotes={};lastNews='';lastTrades=null;lastHoldings='';lastFuture='';quantity.value=1;find('#market-search').value='';root.querySelectorAll('.market-watch-row').forEach(row=>row.hidden=false);find('[data-market-search-empty]').hidden=true;const pause=find('[data-market-action="pause-chart"]');pause.textContent='Pause chart';pause.setAttribute('aria-pressed','false');message.textContent='';}
  function changeCondition(event){if(event.target.matches('[data-market-news-filter]')){newsFilter=event.target.value;dialog.close();lastNews='';update();dialog.showModal();return;}if(event.target.matches('[data-move-select]')&&event.target.value!=='')explainMove(Number(event.target.value));}
  function explainMove(index){
    if(!renderedBars.length)return;
    inspectedIndex=Math.max(0,Math.min(renderedBars.length-1,index));
    const bar=renderedBars[inspectedIndex],company=state.companies.find(c=>c.symbol===selected),change=(bar.close/bar.open-1)*100;
    frozenChart=true;
    const pause=find('[data-market-action="pause-chart"]');pause.textContent='Resume chart';pause.setAttribute('aria-pressed','true');
    find('[data-market-action="move-news"]').disabled=!bar.move;
    find('[data-move-card]').hidden=false;
    const marker=find('[data-move-marker]'),x=10+inspectedIndex/Math.max(1,renderedBars.length-1)*780;
    marker.setAttribute('x1',x);marker.setAttribute('x2',x);marker.setAttribute('visibility','visible');
    find('#market-move-title').textContent=company.name+' '+(change<0?'dropped':change>0?'rose':'held steady');
    const stamp=bar.move?` · ${qatarTimestamp(bar.move.time??state.lastTickAt-(state.tick-bar.move.tick)*MARKET_INTERVAL)}`:'';
    find('[data-move-price]').textContent=`${money(bar.open)} → ${money(bar.close)} QAR · ${change>0?'+':''}${change.toFixed(2)}%${stamp}`;
    find('[data-move-cause]').textContent=bar.move?.title||'Earlier simulated trading';
    find('[data-move-detail]').textContent=bar.move?.detail||`The price ${change<0?'fell':'rose'} by ${Math.abs(change).toFixed(2)}% in this minute. This older point has no saved event record, so its specific news catalyst cannot be recovered.`;
    find('[data-move-drivers]').innerHTML=(bar.move?.drivers||[]).filter(d=>Math.abs(d.value)>=.00001).slice(0,3).map(d=>`<div><span>${esc(d.title)}</span><b>${d.value>0?'+':''}${(d.value*100).toFixed(2)}%</b></div>`).join('');
    find('[data-market-chart-status]').textContent='Chart paused while you inspect; quotes and orders remain active.';
  }
  function chartKey(event){
    if(!event.target.matches('[data-inspect-chart]'))return;
    if(['ArrowLeft','ArrowRight','Enter',' '].includes(event.key)){event.preventDefault();explainMove(event.key==='ArrowLeft'?inspectedIndex-1:event.key==='ArrowRight'?inspectedIndex+1:inspectedIndex);}
    if(event.key==='Escape'){find('[data-move-card]').hidden=true;find('[data-move-marker]').setAttribute('visibility','hidden');event.target.focus();}
  }
  async function click(event) {
    const nav=event.target.closest('button[data-view]');
    if(nav){
      const back=nav.classList.contains('back-list');
      switchView(back?returnView:nav.dataset.view);
      if(back){
        window.scrollTo({top:returnY,behavior:'instant'});
        if(returnButton?.isConnected&&!returnButton.hidden)returnButton.focus({preventScroll:true});
      }else window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    const open=event.target.closest('[data-ticket]');
    if(open){
      side=open.dataset.ticket;quantity.value='1';message.textContent='';
      sheet.append(ticket);sheet.showModal();update();return;
    }
    const plot=event.target.closest('[data-inspect-chart]');
    if(plot){const rect=plot.getBoundingClientRect();explainMove(Math.round((((event.clientX-rect.left)/rect.width)*800-10)/780*(renderedBars.length-1)));return;}

    const button = event.target.closest('[data-market-action]');
    if (!button) return;
    const action = button.dataset.marketAction;
    if(action==='retry'){refresh();return;}
    if(action==='clear-filter'){
      find('#market-search').value='';find('.watch-filter').value='all';filterWatch();
      find('#market-search').focus({preventScroll:true});return;
    }
    if(action==='star'){
      if(stars.has(selected))stars.delete(selected);else stars.add(selected);
      try{localStorage.setItem(key+'-stars',JSON.stringify([...stars]));}catch{}
      update();return;
    }

    if(action==='move-news'){
      if(viewer.open)viewer.close();
      newsFilter=selected;find('[data-market-news-filter]').value=selected;lastNews='';update();dialog.showModal();const bar=renderedBars[inspectedIndex];find(`[data-news-id="candle-${selected}-${bar.move?.tick}"]`)?.scrollIntoView({block:'start'});return;}
    if(action==='close-move'){find('[data-move-card]').hidden=true;find('[data-move-marker]').setAttribute('visibility','hidden');find('[data-inspect-chart]').focus();return;}
    if(action==='inspect-move'){explainMove(Number(button.dataset.index));return;}
    if(action==='explain-latest'){explainMove(renderedBars.length-1);return;}
    if(['company','news-company','future-company','chart-mode','chart-range','pause-chart','confirm-reset','undo-reset'].includes(action)){find('[data-move-card]').hidden=true;find('[data-move-marker]').setAttribute('visibility','hidden');}
    if(action==='reset'){find('[data-reset-error]').textContent='';resetDialog.showModal();return;}
    if(action==='cancel-reset'){resetDialog.close();return;}
    if(action==='confirm-reset'||action==='undo-reset'){
      if(busy)return;busy=true;button.disabled=true;
      try{
        await transact(action==='confirm-reset'?'reset':'restore');
        if(resetDialog.open)resetDialog.close();
        find('.market-options').open=false;
        find('[data-reset-status]').textContent='Market restarted';
        const focus=hasBackup?find('.market-undo-link'):find('.market-account');
        if(!hasBackup)focus.tabIndex=-1;
        focus.focus({preventScroll:true});
        if(hasBackup)focus.scrollIntoView({block:'nearest'});
      }catch(error){(resetDialog.open?find('[data-reset-error]'):find('[data-reset-status]')).textContent=error.message;}
      finally{busy=false;button.disabled=false;update();}return;
    }
    if(action==='chart-mode'){chartMode=button.dataset.mode;frozenChart=false;}
    if(action==='chart-range'){chartRange=Number(button.dataset.range);frozenChart=false;}
    if(action==='pause-chart'){frozenChart=!frozenChart;}
    const pause=find('[data-market-action="pause-chart"]');pause.textContent=frozenChart?'Resume chart':'Pause chart';pause.setAttribute('aria-pressed',String(frozenChart));
    if(['chart-mode','chart-range','pause-chart'].includes(action))update();
    if (action === 'company' || action === 'news-company' || action==='future-company') {
      selected = button.dataset.symbol;
      if(phoneLayout.matches){
        if(page.dataset.view!=='detail'){
          returnView=page.dataset.view;returnY=window.scrollY;returnButton=button;
          find('.back-list').textContent=returnView==='portfolio'?'← Portfolio':'← Companies';
        }
        switchView('detail');
      }
      quantity.value='1';side='buy';
      if(action==='news-company'||action==='future-company'){find('#market-search').value='';root.querySelectorAll('.market-watch-row').forEach(row=>row.hidden=false);find('[data-market-search-empty]').hidden=true;}
      resetCompanyChart();
      if(action==='future-company'){const owned=state.holdings[selected]?.quantity||0;side=button.dataset.futureDirection==='down'&&owned?'sell':'buy';quantity.value=owned&&side==='sell'?owned:1;}
      message.textContent = '';
      if (dialog.open) dialog.close();
      update();
      const mobile=matchMedia('(max-width:760px)').matches;
      if(mobile){window.scrollTo({top:0,behavior:'instant'});find('.back-list').focus({preventScroll:true});return;}
      find('[data-market-name]').scrollIntoView({block:mobile?'start':'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    }
    if (action === 'side') { side = button.dataset.side; if(!message.dataset.pending)message.textContent = ''; update(); }
    if(action==='news-tab'){newsTab=button.dataset.tab;find('[data-news-latest]').hidden=newsTab!=='latest';find('[data-news-future]').hidden=newsTab!=='future';root.querySelectorAll('[data-market-action="news-tab"]').forEach(b=>{const active=b.dataset.tab===newsTab;b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});dialog.scrollTop=0;}
    if(action==='future-window'){futureHours=Number(button.dataset.hours);root.querySelectorAll('[data-market-action="future-window"]').forEach(b=>{const active=Number(b.dataset.hours)===futureHours;b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-outline',active);b.classList.toggle('btn-quiet',!active);});update();}
    if (action === 'news') {newsFilter=selected;find('[data-market-news-filter]').value=selected;lastNews='';update();dialog.showModal();}
    if(action==='refresh-news'){dialog.close();lastNews='';update();dialog.showModal();}
    if (action === 'close-news') dialog.close();
  }
  function input(event){
    if(event.target===quantity){if(!message.dataset.pending)message.textContent='';update();}
    if(event.target.id==='market-search')filterWatch();
  }
  let failures=0,retryAt=0;
  const refresh=()=>{
    if(disposed||pendingRead||busy)return;
    const retry=find('[data-market-action=retry]');
    retry.disabled=true;
    return transact().then(()=>{
    if(disposed)return;
    root.querySelector('[data-app-loading]')?.remove();root.classList.remove('market-is-loading');root.removeAttribute('aria-busy');
    failures=0;retryAt=0;
    delete page.dataset.offline;find('.market-connection').hidden=true;
    if(message.dataset.pending==='true'){
      message.textContent='Reconnected. Check Orders for the last trade before placing another.';
      delete message.dataset.pending;
    }
  }).catch(error=>{
    if(disposed)return;
    root.querySelector('[data-app-loading]')?.remove();root.classList.remove('market-is-loading');root.removeAttribute('aria-busy');
    if(revision<0)page.dataset.offline='true';
    retryAt=Date.now()+Math.min(15000,1000*2**failures++);
    find('.market-connection').hidden=false;
    const notice=find('.market-connection span');
    const status=error.connectionLost?(revision<0?'Market unavailable. Check your connection. We’ll keep retrying.':'Reconnecting · Showing last known prices.'):error.message;
    if(notice.textContent!==status)notice.textContent=status;
  }).finally(()=>{retry.disabled=false;});
  };
  window.addEventListener('online',refresh);
  root.addEventListener('click', click);
  root.addEventListener('keydown',chartKey);
  root.addEventListener('submit', submit);
  root.addEventListener('input', input);
  root.addEventListener('change',changeCondition);

  find('[data-market-references]').innerHTML=state.companies.map(c=>`<p><strong>${esc(c.name)}</strong> · starting reference ${money(c.referencePrice)} QAR</p>`).join('');
  find('[data-reset-notice]').hidden=!hasBackup;
  refresh();
  const timer=setInterval(()=>{if(!document.hidden&&Date.now()>=retryAt)refresh();},MARKET_INTERVAL);
  return () => {
    disposed = true;
    if(viewer.open)viewer.close();
    const archive=options.querySelector('a[download]');if(archive)URL.revokeObjectURL(archive.href);
    closeSheet();if(orderDialog.open)orderDialog.close();
    window.removeEventListener('online',refresh);
    clearInterval(timer);
    if (dialog.open) dialog.close();
    if(resetDialog.open)resetDialog.close();
    root.removeEventListener('click', click);
    root.removeEventListener('keydown',chartKey);
    root.removeEventListener('submit', submit);
    root.removeEventListener('input', input);
    root.removeEventListener('change',changeCondition);

    phoneLayout.removeEventListener('change',syncMoreDetails);
  };
}
