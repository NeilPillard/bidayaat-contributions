const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

const width = 800;
const height = 240;
const padding = 10;
const plotWidth = width - padding * 2;
const plotHeight = height - padding * 2;
const dayX = (index, days) => padding + index * plotWidth / (days - 1);
const valueY = (value, min, max) => padding + (max - value) * plotHeight / (max - min);
const formatIndex = new Intl.NumberFormat('en', {maximumFractionDigits: 1});
const formatChange = new Intl.NumberFormat('en', {style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero'});

export function comparisonChange(value, baseline) {
  return baseline === 0 ? null : (value - baseline) / baseline;
}

export function createMarketChart(companies) {
  const valid = companies.filter(({chart}) => chart?.length > 1 && chart[0] > 0 && chart.every(Number.isFinite));
  if (!valid.length) return '<p class="market-chart">No market series are available for this case.</p>';
  const days = Math.max(...valid.map(company => company.chart.length));
  const series = valid.map(({name, chart}) => ({
    name,
    values: Array.from({length: days}, (_, index) => {
      const position = index * (chart.length - 1) / (days - 1);
      const low = Math.floor(position);
      const high = Math.ceil(position);
      return (chart[low] + (chart[high] - chart[low]) * (position - low)) / chart[0] * 100;
    }),
  }));
  const values = series.flatMap(item => item.values);
  const low = Math.min(...values) - 1;
  const high = Math.max(...values) + 1;
  const interval = Math.max(5, (high - low) / 5);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = [1, 2, 5, 10].find(number => number * magnitude >= interval) * magnitude;
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const ticks = Array.from({length: (max - min) / step + 1}, (_, index) => max - index * step);
  const theme = index => `series-${index % 3}`;
  const paths = series.map((item, index) => {
    const path = item.values.map((value, day) => `${day ? 'L' : 'M'}${dayX(day, days)} ${valueY(value, min, max)}`).join(' ');
    return `<path class="market-series ${theme(index)}" data-series="${index}" d="${path}" vector-effect="non-scaling-stroke"/>`;
  }).join('');
  const legend = series.map((item, index) => `
    <button class="market-legend-button ${theme(index)}" type="button" data-chart-toggle="${index}" aria-pressed="true" aria-label="${esc(item.name)}">
      <span class="market-company"><i aria-hidden="true"></i>${esc(item.name)}</span>
      <span class="market-quote" aria-hidden="true"><strong data-chart-value>100</strong><span data-chart-change>0%</span></span>
    </button>`).join('');
  const data = esc(JSON.stringify({series, min, max, days}));

  return `<div class="market-chart" data-chart-data='${data}' data-baseline="0">
    <div class="market-chart-tools"><strong>Simulated price index</strong><span>Day 1 = 100</span></div>
    <div class="market-chart-area">
      <div class="market-y-axis" aria-hidden="true">${ticks.map(value => `<span>${formatIndex.format(value)}</span>`).join('')}</div>
      <svg class="market-chart-plot" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Simulated price trends. Use the day slider or step buttons to explore the values.">
        <path d="${ticks.map(value => `M0 ${valueY(value, min, max)}H${width}`).join(' ')}" class="market-grid"/>
        <path d="M0 ${valueY(100, min, max)}H${width}" class="market-start-line"/>
        <line class="market-baseline" data-chart-baseline x1="${padding}" y1="${padding}" x2="${padding}" y2="${height-padding}" visibility="hidden"/>
        ${paths}
        <line class="market-crosshair" data-chart-cursor x1="${padding}" y1="${padding}" x2="${padding}" y2="${height-padding}"/>
        ${series.map((item, index) => `<circle class="market-active-dot ${theme(index)}" data-dot="${index}" cx="${padding}" cy="${valueY(item.values[0], min, max)}" r="3" vector-effect="non-scaling-stroke"/>`).join('')}
      </svg>
      <input class="market-chart-range" type="range" min="1" max="${days}" value="1" step="1" aria-label="Explore fictional market days" aria-valuetext="Day 1" data-chart-range>
      <div class="market-x-axis" aria-hidden="true"><span>Day 1</span><span>Day ${days}</span></div>
    </div>
    <div class="market-timeline">
      <div class="market-day-controls" role="group" aria-label="Timeline controls">
        <button class="market-control" type="button" data-chart-step="-1" aria-label="Previous day" aria-disabled="true">‹</button>
        <strong class="market-day" data-chart-day aria-hidden="true">Day 1</strong>
        <button class="market-control" type="button" data-chart-step="1" aria-label="Next day" aria-disabled="false">›</button>
      </div>
      <button class="market-control market-play" type="button" data-chart-play><span aria-hidden="true">▶</span> Play timeline</button>
    </div>
    <div class="market-comparison">
      <div class="market-chart-tools">
        <p>Change since <strong data-chart-baseline-day>Day 1</strong></p>
        <div class="market-baseline-controls">
          <button type="button" class="market-text-button" data-chart-pin aria-disabled="true">Compare from this day</button>
          <button type="button" class="market-text-button hidden" data-chart-reset>Reset to Day 1</button>
        </div>
      </div>
      <div class="market-legend" role="group" aria-label="Toggle companies">${legend}</div>
      <p class="market-empty hidden" data-chart-empty>No companies selected. Select a company to show its trend.</p>
      <p class="sr-only" data-chart-readout role="status"></p>
    </div>
  </div>`;
}

function updatePoint(chart, index, announce = true) {
  const {series, min, max, days} = JSON.parse(chart.dataset.chartData);
  const range = chart.querySelector('[data-chart-range]');
  const base = Number(chart.dataset.baseline);
  const day = `Day ${index + 1}`;
  range.value = index + 1;
  range.setAttribute('aria-valuetext', day);
  chart.querySelector('[data-chart-day]').textContent = day;
  chart.querySelector('[data-chart-baseline-day]').textContent = `Day ${base + 1}`;
  chart.querySelector('[data-chart-pin]').setAttribute('aria-disabled', String(index === base));
  chart.querySelector('[data-chart-reset]').classList.toggle('hidden', base === 0);
  chart.querySelector('[data-chart-step="-1"]').setAttribute('aria-disabled', String(index === 0));
  chart.querySelector('[data-chart-step="1"]').setAttribute('aria-disabled', String(index === days - 1));
  const cursor = chart.querySelector('[data-chart-cursor]');
  const baseline = chart.querySelector('[data-chart-baseline]');
  for (const [line, point] of [[cursor, index], [baseline, base]]) {
    line.setAttribute('x1', dayX(point, days));
    line.setAttribute('x2', dayX(point, days));
  }
  baseline.setAttribute('visibility', base ? 'visible' : 'hidden');

  const summary = [];
  series.forEach((item, seriesIndex) => {
    const value = item.values[index];
    const change = comparisonChange(value, item.values[base]);
    const button = chart.querySelector(`[data-chart-toggle="${seriesIndex}"]`);
    const dot = chart.querySelector(`[data-dot="${seriesIndex}"]`);
    const visible = button.getAttribute('aria-pressed') === 'true';
    const changeLabel = change === null ? 'Not available' : formatChange.format(change);
    button.querySelector('[data-chart-value]').textContent = formatIndex.format(value);
    button.querySelector('[data-chart-change]').textContent = changeLabel;
    button.querySelector('[data-chart-change]').dataset.direction = !change ? 'flat' : change > 0 ? 'up' : 'down';
    dot.setAttribute('cx', dayX(index, days));
    dot.setAttribute('cy', valueY(value, min, max));
    dot.classList.toggle('is-muted', !visible);
    chart.querySelector(`[data-series="${seriesIndex}"]`).classList.toggle('is-muted', !visible);
    if (visible) summary.push(`${item.name} ${formatIndex.format(value)}, ${change === null ? 'change unavailable' : changeLabel}`);
  });
  chart.querySelector('[data-chart-empty]').classList.toggle('hidden', summary.length > 0);
  if (announce) {
    chart.querySelector('[data-chart-readout]').textContent =
      `${day}, compared with Day ${base + 1}. ${summary.join('; ') || 'No companies selected.'}`;
  }
}

export function bindMarketChartEvents(root) {
  let playback;
  const stop = () => {
    if (!playback) return;
    clearInterval(playback.timer);
    playback.button.innerHTML = '<span aria-hidden="true">▶</span> Play timeline';
    playback = undefined;
  };

  function inspectPlot(event) {
    const plot = event.target.closest('.market-chart-plot');
    if (!plot) return;
    const chart = plot.closest('.market-chart');
    if (event.type === 'pointerdown') stop();
    else if (playback) return;
    const rect = plot.getBoundingClientRect();
    const range = chart.querySelector('[data-chart-range]');
    const fraction = ((event.clientX - rect.left) / rect.width * width - padding) / plotWidth;
    const index = Math.max(0, Math.min(Number(range.max) - 1, Math.round(fraction * (Number(range.max) - 1))));
    const selected = event.type === 'pointerdown';
    if (selected || Number(range.value) - 1 !== index) updatePoint(chart, index, selected);
  }

  root.addEventListener('pointermove', inspectPlot);
  root.addEventListener('pointerdown', inspectPlot);
  root.addEventListener('input', event => {
    const range = event.target;
    if (!range.matches('[data-chart-range]')) return;
    stop();
    updatePoint(range.closest('.market-chart'), Number(range.value) - 1);
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('.market-chart button');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    const chart = button.closest('.market-chart');
    const range = chart.querySelector('[data-chart-range]');
    let index = Number(range.value) - 1;
    if (button.matches('[data-chart-play]')) {
      const wasPlaying = playback?.button === button;
      stop();
      if (wasPlaying) return;
      if (Number(range.value) === Number(range.max)) updatePoint(chart, 0, false);
      button.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause timeline';
      playback = {button, timer: setInterval(() => {
        if (!chart.isConnected || document.hidden) return stop();
        const next = Number(range.value);
        const last = next === Number(range.max) - 1;
        updatePoint(chart, next, last);
        if (last) stop();
      }, 650)};
      return;
    }

    stop();
    if (button.matches('[data-chart-toggle]')) {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    }
    if (button.matches('[data-chart-step]')) index += Number(button.dataset.chartStep);
    if (button.matches('[data-chart-pin]')) chart.dataset.baseline = index;
    if (button.matches('[data-chart-reset]')) {
      chart.dataset.baseline = '0';
      if (index === 0) range.focus();
      else chart.querySelector('[data-chart-pin]').focus();
    }
    updatePoint(chart, index);
  });
}
