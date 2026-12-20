const companies = [
  {
    id: 'a', name: 'Company A', brand:'Dune Transit', icon:'M4 16V6Q4 3 8 3H16Q20 3 20 6V16H4ZM4 11H20M8 16V20M16 16V20M8 13.5H9M15 13.5H16', color: 'red',
    headline: 'A proposed merger',
    news: 'A larger network could attract customers. Combining the businesses could also be costly.',
    shortNews: 'More customers, but higher costs.',
    prices: [64, 58, 72, 49, 24, 38, 68, 91, 77, 83, 110, 225, 244, 198, 151, 179, 235, 266, 223, 209, 252, 294, 271, 230, 249, 306, 322, 281, 303, 327, 340],
  },
  {
    id: 'b', name: 'Company B', brand:'Pearl Devices', icon:'M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2ZM10 5H14M11 19H13M9 10L12 8L15 10V13L12 15L9 13Z', color: 'blue',
    headline: 'A new product',
    news: 'A launch could open a new market. Demand is still uncertain.',
    shortNews: 'New sales, but uncertain demand.',
    prices: [174, 189, 208, 225, 202, 193, 218, 204, 182, 196, 205, 179, 162, 190, 214, 202, 86, 62, 97, 134, 155, 112, 50, 71, 88, 44, 24, 45, 12, 29, 18],
  },
];
const samples = 19;
const duration = 12000;
const ticks = [360, 270, 180, 90, 0];
const price = (company, point) => {
  const position = point;
  const index = Math.floor(position);
  const next = Math.min(index + 1, company.prices.length - 1);
  return company.prices[index] + (company.prices[next] - company.prices[index]) * (position - index);
};
const x = point => 10 + point / samples * 780;
const y = value => 10 + (360 - value) / 360 * 260;
const seriesPath = (company, point) => {
  const points = Array.from({length: Math.floor(point) + 1}, (_, sample) => sample);
  if (point % 1) points.push(point);
  return points.map((sample, position) => `${position ? 'L' : 'M'}${x(sample)} ${y(price(company, sample))}`).join(' ');
};
const money = value => `${value.toFixed(2)} QAR`;

// Only the first 20 closes can be entry points. Each has ten subsequent closes.
export function allocationValue(entry,exit){
  if(!Number.isFinite(entry)||entry<=0||!Number.isFinite(exit)||exit<0)throw new RangeError('Invalid quote');
  return Math.round(10000*exit/entry);
}

export function settleChallenge(id,day){
  const company=companies.find(c=>c.id===id);
  if(!company||!Number.isInteger(day)||day<1||day>samples+1)throw new RangeError('Invalid investment');
  const prices=company.prices.slice(day-1,day+10);
  const entry=prices[0],exit=prices.at(-1);
  const values=prices.map(quote=>allocationValue(entry,quote));
  return {day,id,entry,exit,values,final:values.at(-1)};
}

export function challengeResult(id,day){
  const {entry,exit,values,final}=settleChallenge(id,day);
  const low=Math.min(...values),span=Math.max(1,Math.max(...values)-low);
  const points=values.map((value,i)=>[10+i*48,110-(value-low)/span*96]);
  const label=final>10000?'gain':final<10000?'loss':'no change';
  const change=(final-10000)/100;
  const signed=(change>0?'+':'')+change.toFixed(2);
  const name='Company '+id.toUpperCase();
  const other=settleChallenge(id==='a'?'b':'a',day);
  const insight=id==='a'?'A merger can expand a business, but integration costs matter.':'A product launch can open a market, but the company still needs buyers.';
  return `<section class="challenge-result" data-outcome="${label}" aria-labelledby="challenge-title">
    <p class="eyebrow">${name} · Day ${day} to day ${day+10}</p>
    <h1 id="challenge-title">Your 100 QAR became <strong>${money(final/100)}</strong></h1>
    <p class="challenge-return">${signed} QAR (${signed}%) · ${label}</p>
    <figure><svg viewBox="0 0 500 124" role="img" aria-label="Virtual investment value over ten days in QAR: ${values.map(v=>(v/100).toFixed(2)).join(', ')}">
      <path d="M10 ${points[0][1]}H490" stroke="currentColor" opacity=".4" stroke-dasharray="4 5"/>
      <polyline points="${points.join(' ')}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="3" pathLength="1"/>
      ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join('')}
    </svg><figcaption><span>Day ${day} · 100 QAR</span><span>Day ${day+10} · ${money(final/100)}</span></figcaption></figure>
    <button type="button" class="btn btn-outline" data-result-play>Replay ten days</button>
    <h2>What happened?</h2>
    <p>${id==="a"?"Investors weighed the merger’s expansion plans against integration costs.":"Investors reassessed demand after the launch."} The simulated share price moved from ${money(entry)} to ${money(exit)}. Your virtual investment followed the same percentage change.</p>
    <details><summary>See the calculation</summary><p>100 QAR × ${exit} ÷ ${entry} = ${money(final/100)}. The simulation allows fractional shares and charges no fees.</p></details>
    <h2>What can you learn?</h2><p>${insight} A headline alone cannot predict a return. Compare the same company on a different starting day.</p>
    <details><summary>What if you chose Company ${other.id.toUpperCase()}?</summary><p>Over the same 10 days, 100 QAR would have become <strong>${money(other.final/100)}</strong> (${((other.final-10000)/100).toFixed(2)}%). Its price moved from ${money(other.entry)} to ${money(other.exit)}. A different start day can change the comparison.</p></details>
    <div class="challenge-actions"><button class="btn btn-primary" data-action="continue-onboarding">Continue learning</button>
    <button class="btn btn-outline" data-action="challenge-replay">Try another investment</button></div>
  </section>`;
}

export function createLandingMarket() {
  return `<div class="investment-news" role="group" aria-label="Choose a company for your 100 QAR">
    ${companies.map((company, index) => `<button type="button" class="investment-news-item investment-${company.color}" data-investment-company="${index}" aria-label="Choose ${company.name}" aria-describedby="investment-news-${company.id}"><span class="investment-news-company"><svg class="venture-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${company.icon}"/></svg>Company <span class="investment-company-letter">${company.id.toUpperCase()}</span></span><span class="venture-name">${company.brand}</span><span class="investment-news-headline">${company.headline}</span><span class="investment-news-copy" id="investment-news-${company.id}">${company.news}</span><span class="investment-news-short" aria-hidden="true">${company.shortNews}</span><span class="choose-company">Choose ${company.id.toUpperCase()} →</span></button>`).join('')}
  </div><div class="market-chart investment-chart">
    <div class="investment-chart-head">
    <div class="investment-prices" role="group" aria-label="Share prices at the displayed day">
      ${companies.map((company, index) => `<div class="investment-price investment-${company.color}"><span>Company <span class="investment-company-letter">${company.id.toUpperCase()}</span></span><strong data-investment-quote="${index}">${money(company.prices[0])}</strong></div>`).join('')}
    </div>
    <div class="investment-playback"><span class="investment-axis-caption">Share price (QAR)</span><span data-investment-day>Day 1</span><button class="investment-play" type="button" data-investment-play aria-label="Pause chart animation">Pause</button></div>
    </div>
    <div class="investment-plot-wrap">
      <div class="investment-y-axis" aria-hidden="true">${ticks.map(value => `<span>${value}</span>`).join('')}</div>
      <svg class="investment-plot" viewBox="0 0 800 280" preserveAspectRatio="none" role="img" aria-label="Simulated prices up to the selected day. Use the timeline to read both prices.">
        <path class="investment-grid" d="${ticks.map(value => `M10 ${y(value)}H790`).join(' ')} M10 10V270 M252 10V270 M521 10V270 M790 10V270" />
        <path class="investment-axis-line" d="M10 10V270H790" />
        <line class="investment-cursor" data-investment-cursor x1="10" x2="10" y1="10" y2="270" />
        ${companies.map((company, index) => `<path class="investment-line investment-${company.color}" data-investment-line="${index}" d="M10 ${y(company.prices[0])}"/><circle class="investment-dot investment-${company.color}" data-investment-dot="${index}" cx="10" cy="${y(company.prices[0])}" r="4"/>`).join('')}
      </svg>
      <div class="investment-x-axis" aria-hidden="true"><span>Day 1</span><span>Day 7</span><span>Day 14</span><span>Day 20</span></div>
    </div>
    <input class="investment-timeline" type="range" min="0" max="19" step="1" value="0" aria-label="Choose entry day from 1 to 20" aria-valuetext="Day 1" data-investment-range>
  </div>`;
}

export function bindLandingMarket(root, onChoose) {
  const chart = root.querySelector('.investment-chart');
  const plot = chart.querySelector('.investment-plot');
  const play = chart.querySelector('[data-investment-play]');
  const tip=document.createElement('span');
  tip.className='price-tip';tip.hidden=true;tip.setAttribute('aria-hidden','true');
  plot.parentElement.append(tip);
  function describeDay(i){
    tip.textContent=`Day ${i+1} · A ${companies[0].prices[i]} · B ${companies[1].prices[i]} QAR`;
    tip.hidden=false;
  }
  function hideTip(){tip.hidden=true;}
  let point = samples;
  let selectionTimer;
  let playing = false;
  let frame;
  let previousTime;
  let resumeAfterHover = false;
  const range = chart.querySelector('[data-investment-range]');

  function update() {
    const day = `Day ${Math.round(point)+1}`;
    chart.querySelector('[data-investment-day]').textContent = day+' → '+(Math.round(point)+11);
    range.value = point;
    range.setAttribute('aria-valuetext', day+', '+companies.map(c=>c.name+' '+money(price(c,Math.round(point)))).join(', '));
    const cursor = chart.querySelector('[data-investment-cursor]');
    cursor.setAttribute('x1', x(point));
    cursor.setAttribute('x2', x(point));
    companies.forEach((company, index) => {
      chart.querySelector(`[data-investment-line="${index}"]`).setAttribute('d', seriesPath(company, point));
      const dot = chart.querySelector(`[data-investment-dot="${index}"]`);
      dot.setAttribute('cx', x(point));
      dot.setAttribute('cy', y(price(company, point)));
      chart.querySelector(`[data-investment-quote="${index}"]`).textContent = money(price(company, Math.round(point)));
    });
    play.textContent = playing ? 'Pause' : point >= samples ? 'Replay' : 'Play';
    play.setAttribute('aria-label', `${playing ? 'Pause' : point >= samples ? 'Replay' : 'Play'} chart animation`);
  }

  function animate(time) {
    if (playing && !document.hidden && !document.body.classList.contains('guided-tour-open') && previousTime !== undefined) {
      point = Math.min(samples, point + Math.min(time - previousTime, 100) / duration * samples);
      if (point === samples) playing = false;
      update();
    }
    previousTime = time;
    if (playing) frame = requestAnimationFrame(animate);
  }

  function togglePlayback() {
    resumeAfterHover = false;
    hideTip();playing = !playing;
    if (playing && point === samples) point = 0;
    previousTime = undefined;
    cancelAnimationFrame(frame);
    update();
    if (playing) frame = requestAnimationFrame(animate);
  }

  function inspect(event) {
    if(selectionTimer)return;
    const rect=plot.getBoundingClientRect();
    const i=Math.round(Math.max(0,Math.min(samples,((event.clientX-rect.left)/rect.width*800-10)/780*samples)));
    if(event.type==='pointermove'&&!event.buttons){if(!playing&&i<=point)describeDay(i);else hideTip();return;}
    describeDay(i);
    if (event.type === 'pointermove' && playing) resumeAfterHover = true;
    if (event.type === 'pointerdown') resumeAfterHover = false;
    playing = false;
    cancelAnimationFrame(frame);
    const bounds = plot.getBoundingClientRect();
    point = Math.round(Math.max(0, Math.min(samples, ((event.clientX - bounds.left) / bounds.width * 800 - 10) / 780 * samples)));
    update();
  }

  function leavePlot() {
    hideTip();
    if(selectionTimer)return;
    if (!resumeAfterHover) return;
    resumeAfterHover = false;
    playing = point < samples;
    previousTime = undefined;
    update();
    if (playing) frame = requestAnimationFrame(animate);
  }

  function scrub() {
    resumeAfterHover = false;
    playing = false;
    cancelAnimationFrame(frame);
    point = Number(range.value);describeDay(point);
    update();
  }

  function choose(event) {
    const button = event.target.closest('[data-investment-company]');
    if (!button || selectionTimer) return;
    const selected = Number(button.dataset.investmentCompany);
    playing=false;
    cancelAnimationFrame(frame);
    const day=Math.round(point)+1;
    for(const option of root.querySelectorAll('[data-investment-company]')){
      option.setAttribute('aria-pressed', String(option===button));
      option.disabled=true;
    }
    button.querySelector('.choose-company').textContent='Investing 100 QAR…';
    range.disabled=play.disabled=true;
    const finish=()=>onChoose(companies[selected].id,day);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return finish();
    const budget=root.querySelector('.investment-budget strong')?.getBoundingClientRect();
    const target=button.querySelector('.choose-company');
    if(budget&&target.animate){
      const box=target.getBoundingClientRect();
      target.animate([{transform:`translate(${budget.left-box.left}px,${budget.top-box.top}px)`,opacity:.25},{transform:'none',opacity:1}],{duration:420,easing:'ease-out'});
    }
    selectionTimer=setTimeout(finish,550);
  }

  play.addEventListener('click', togglePlayback);
  plot.addEventListener('pointermove', inspect);
  plot.addEventListener('pointerdown', inspect);
  root.addEventListener('click', choose);
  plot.addEventListener('pointerleave', leavePlot);
  range.addEventListener('blur',hideTip);
  range.addEventListener('input', scrub);
  update();
  if (playing) frame = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(selectionTimer);
    play.removeEventListener('click', togglePlayback);
    plot.removeEventListener('pointermove', inspect);
    plot.removeEventListener('pointerdown', inspect);
    root.removeEventListener('click', choose);
    plot.removeEventListener('pointerleave', leavePlot);
    range.removeEventListener('blur',hideTip);tip.remove();
    range.removeEventListener('input', scrub);
  };
}

export function bindResult(root){
  const button=root.querySelector('[data-result-play]');
  const line=root.querySelector('polyline');
  const dots=root.querySelectorAll('circle');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let animation;
  function play(){
    if(reduced.matches){button.hidden=true;return;}
    if(animation?.playState==='running'){
      animation.pause();button.textContent='Resume';return;
    }
    if(animation?.playState==='paused')animation.play();
    else{
      dots.forEach(dot=>dot.style.visibility='hidden');
      animation=line.animate([{strokeDasharray:'1',strokeDashoffset:'1'},{strokeDasharray:'1',strokeDashoffset:'0'}],{duration:2400});
      animation.onfinish=()=>{
        dots.forEach(dot=>dot.style.visibility='');
        button.textContent='Replay ten days';
      };
    }
    button.textContent='Pause';
  }
  button.onclick=play;
  play();
  return ()=>animation?.cancel();
}
