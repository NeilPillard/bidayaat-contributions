const companies = [
  {
    id: 'a', name: 'Company A', color: 'red',
    headline: 'Just made it official.',
    news: 'It merged with a major rival. Investors expect more customers and lower costs. The share price took the lift.',
    shortNews: 'A merger could bring more customers and lower costs.',
    prices: [64, 58, 72, 49, 24, 38, 68, 91, 77, 83, 110, 225, 244, 198, 151, 179, 235, 266, 223, 209, 252, 294, 271, 230, 249, 306, 322, 281, 303, 327, 340],
  },
  {
    id: 'b', name: 'Company B', color: 'blue',
    headline: 'Big launch. Bigger facepalm.',
    news: 'Its new product flopped. Sales missed expectations. Investors found the exit.',
    shortNews: 'Its launch flopped and sales missed expectations.',
    prices: [174, 189, 208, 225, 202, 193, 218, 204, 182, 196, 205, 179, 162, 190, 214, 202, 86, 62, 97, 134, 155, 112, 50, 71, 88, 44, 24, 45, 12, 29, 18],
  },
];
const samples = 90;
const duration = 12000;
const ticks = [360, 270, 180, 90, 0];
const price = (company, point) => {
  const position = point / samples * (company.prices.length - 1);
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

export function createLandingMarket() {
  return `<div class="investment-news" role="group" aria-label="Choose a company for your 100 QAR">
    ${companies.map((company, index) => `<button type="button" class="investment-news-item investment-${company.color}" data-investment-company="${index}" aria-label="Choose ${company.name}" aria-describedby="investment-news-${company.id}"><span class="investment-news-company">Company <span class="investment-company-letter">${company.id.toUpperCase()}</span></span><span class="investment-news-headline">${company.headline}</span><span class="investment-news-copy" id="investment-news-${company.id}">${company.news}</span><span class="investment-news-short" aria-hidden="true">${company.shortNews}</span></button>`).join('')}
  </div><div class="market-chart investment-chart">
    <div class="investment-chart-head">
    <div class="investment-prices" role="group" aria-label="Share prices at the displayed day">
      ${companies.map((company, index) => `<div class="investment-price investment-${company.color}"><span>Company <span class="investment-company-letter">${company.id.toUpperCase()}</span></span><strong data-investment-quote="${index}">${money(company.prices[0])}</strong></div>`).join('')}
    </div>
    <div class="investment-playback"><span class="investment-axis-caption">Share price (QAR)</span><span data-investment-day>Day 1</span><button class="investment-play" type="button" data-investment-play aria-label="Pause chart animation">Pause</button></div>
    </div>
    <div class="investment-plot-wrap">
      <div class="investment-y-axis" aria-hidden="true">${ticks.map(value => `<span>${value}</span>`).join('')}</div>
      <svg class="investment-plot" viewBox="0 0 800 280" preserveAspectRatio="none" role="img" aria-label="Example share prices over 30 days. Company A starts at 64 QAR in red, dips to 24 QAR, then surges after a merger, with steep pullbacks and rallies to 340 QAR. Company B starts at 174 QAR in blue, rallies early, then drops sharply after its product launch fails, rebounds sharply, then sells off again and finishes at 18 QAR.">
        <path class="investment-grid" d="${ticks.map(value => `M10 ${y(value)}H790`).join(' ')} M10 10V270 M252 10V270 M521 10V270 M790 10V270" />
        <path class="investment-axis-line" d="M10 10V270H790" />
        <line class="investment-cursor" data-investment-cursor x1="10" x2="10" y1="10" y2="270" />
        ${companies.map(company => `<path class="investment-line investment-history investment-${company.color}" d="${seriesPath(company, samples)}"/>`).join('')}
        ${companies.map((company, index) => `<path class="investment-line investment-${company.color}" data-investment-line="${index}" d="M10 ${y(company.prices[0])}"/><circle class="investment-dot investment-${company.color}" data-investment-dot="${index}" cx="10" cy="${y(company.prices[0])}" r="4"/>`).join('')}
      </svg>
      <div class="investment-x-axis" aria-hidden="true"><span>Day 1</span><span>Day 10</span><span>Day 20</span><span>Day 30</span></div>
    </div>
    <input class="investment-timeline" type="range" min="0" max="90" step="1" value="0" aria-label="Explore share prices over 30 days" aria-valuetext="Day 1" data-investment-range>
  </div>`;
}

export function bindLandingMarket(root, onChoose) {
  const chart = root.querySelector('.investment-chart');
  const plot = chart.querySelector('.investment-plot');
  const play = chart.querySelector('[data-investment-play]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let point = reducedMotion.matches ? samples : 0;
  let playing = !reducedMotion.matches;
  let frame;
  let previousTime;
  let resumeAfterHover = false;
  const range = chart.querySelector('[data-investment-range]');

  function update() {
    const day = `Day ${Math.round(1 + point / samples * 29)}`;
    chart.querySelector('[data-investment-day]').textContent = day;
    range.value = point;
    range.setAttribute('aria-valuetext', day);
    const cursor = chart.querySelector('[data-investment-cursor]');
    cursor.setAttribute('x1', x(point));
    cursor.setAttribute('x2', x(point));
    companies.forEach((company, index) => {
      chart.querySelector(`[data-investment-line="${index}"]`).setAttribute('d', seriesPath(company, point));
      const dot = chart.querySelector(`[data-investment-dot="${index}"]`);
      dot.setAttribute('cx', x(point));
      dot.setAttribute('cy', y(price(company, point)));
      chart.querySelector(`[data-investment-quote="${index}"]`).textContent = money(price(company, point));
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
    playing = !playing;
    if (playing && point === samples) point = 0;
    previousTime = undefined;
    cancelAnimationFrame(frame);
    update();
    if (playing) frame = requestAnimationFrame(animate);
  }

  function inspect(event) {
    if (event.pointerType === 'touch' && event.type === 'pointermove') return;
    if (event.type === 'pointermove' && playing) resumeAfterHover = true;
    if (event.type === 'pointerdown') resumeAfterHover = false;
    playing = false;
    cancelAnimationFrame(frame);
    const bounds = plot.getBoundingClientRect();
    point = Math.max(0, Math.min(samples, ((event.clientX - bounds.left) / bounds.width * 800 - 10) / 780 * samples));
    update();
  }

  function leavePlot() {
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
    point = Number(range.value);
    update();
  }

  function choose(event) {
    const button = event.target.closest('[data-investment-company]');
    if (!button) return;
    const selected = Number(button.dataset.investmentCompany);
    onChoose(companies[selected].id);
  }

  play.addEventListener('click', togglePlayback);
  plot.addEventListener('pointermove', inspect);
  plot.addEventListener('pointerdown', inspect);
  root.addEventListener('click', choose);
  plot.addEventListener('pointerleave', leavePlot);
  range.addEventListener('input', scrub);
  update();
  if (playing) frame = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(frame);
    play.removeEventListener('click', togglePlayback);
    plot.removeEventListener('pointermove', inspect);
    plot.removeEventListener('pointerdown', inspect);
    root.removeEventListener('click', choose);
    plot.removeEventListener('pointerleave', leavePlot);
    range.removeEventListener('input', scrub);
  };
}
