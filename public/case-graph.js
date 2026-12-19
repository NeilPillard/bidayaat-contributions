const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number = value => new Intl.NumberFormat('en', {maximumFractionDigits:2}).format(value);
export function renderCaseGraph(graph) {
  if (!graph) return '';
  let drawing;
  let data = '';
  if (graph.kind === 'flow') {
    drawing = `<svg viewBox="0 0 400 ${graph.labels.length*78-9}" role="img" aria-label="${esc(graph.labels.join(' → '))}">${graph.labels.map((label,i) => `<rect x="12" y="${8+i*78}" width="376" height="50" rx="14" class="lesson-flow-node"/><text x="200" y="${38+i*78}" text-anchor="middle" class="lesson-flow-label">${esc(label)}</text>${i<graph.labels.length-1?`<path d="M200 ${62+i*78}v18m-5-5 5 5 5-5" class="lesson-flow-arrow"/>`:''}`).join('')}</svg>`;
  } else {
    const series = graph.series || [{name:graph.title, values:graph.values}];
    const values = series.flatMap(item => item.values);
    const min = Math.min(0,...values);
    const max = Math.max(1,...values);
    const x = value => 16 + (value-min)/(max-min)*368;
    if(graph.kind==='candle'){
      const c=graph.ohlc,low=Math.min(c.low,c.previousClose)-2,high=Math.max(c.high,c.previousClose)+2;
      const y=v=>190-(v-low)/(high-low)*166;
      drawing=`<svg viewBox="0 0 400 225" role="img" aria-label="Open ${c.open}, high ${c.high}, low ${c.low}, close ${c.close}; previous close ${c.previousClose} QAR"><path d="M48 16V190H380" fill="none" class="lesson-zero-line"/>${[96,100,105,110].map(v=>`<path d="M48 ${y(v)}H380" class="lesson-graph-grid"/><text x="40" y="${y(v)+4}" text-anchor="end" class="lesson-axis-text">${number(v)}</text>`).join('')}<path d="M48 ${y(c.previousClose)}H380" stroke="#777" stroke-dasharray="5 4"/><text x="375" y="${y(c.previousClose)-7}" text-anchor="end" class="lesson-axis-text">Previous close</text><path d="M160 ${y(c.high)}V${y(c.low)}" stroke="#397c56" stroke-width="3"/><rect x="135" y="${y(c.close)}" width="50" height="${y(c.open)-y(c.close)}" rx="3" fill="#397c56"/><text x="205" y="${y(c.close)+4}" class="lesson-axis-text">Close ${c.close}</text><text x="205" y="${y(c.open)+4}" class="lesson-axis-text">Open ${c.open}</text><text x="160" y="212" text-anchor="middle" class="lesson-axis-text">Today’s session</text></svg>`;
    } else if (graph.kind === 'line') {
      const y = value => 180-(value-min)/(max-min)*164;
      drawing = `<svg viewBox="0 0 400 215" role="img" aria-label="${esc(graph.title)}">${[0,.5,1].map(t => {const value=min+(max-min)*t;return `<path d="M48 ${y(value)}H384" class="lesson-graph-grid"/><text x="42" y="${y(value)+4}" text-anchor="end" class="lesson-axis-text">${number(value)}</text>`;}).join('')}${series.map((entry,s) => `<path d="${entry.values.map((v,i)=>`${i?'L':'M'}${48+i/(entry.values.length-1)*336} ${y(v)}`).join(' ')}" class="lesson-graph-line series-${s}"/>`).join('')}${graph.labels.map((label,i)=>`<text x="${48+i/(graph.labels.length-1)*336}" y="202" text-anchor="${i===0?'start':i===graph.labels.length-1?'end':'middle'}" class="lesson-axis-text">${esc(label)}</text>`).join('')}</svg><div class="lesson-graph-legend">${series.map((entry,s)=>`<span><i class="series-${s}"></i>${esc(entry.name)}</span>`).join('')}</div>`;
    } else {
      const height = graph.labels.length*54+38;
      drawing = `<svg viewBox="0 0 400 ${height}" role="img" aria-label="${esc(graph.title)}">${graph.labels.map((label,i)=>{const v=graph.values[i], top=i*54;return `<text x="16" y="${top+15}" class="lesson-bar-label">${esc(label)}</text><text x="384" y="${top+15}" text-anchor="end" class="lesson-bar-value">${number(v)}</text><path d="M16 ${top+36}H384" class="lesson-bar-background"/><rect x="${Math.min(x(0),x(v))}" y="${top+28}" width="${Math.max(Math.abs(x(v)-x(0)),v===0?2:1)}" height="16" rx="4" class="lesson-graph-bar ${v<0?'is-negative':''}"/>`;}).join('')}<path d="M${x(0)} 22V${height-35}" class="lesson-zero-line"/>${[0,.5,1].map(t=>`<text x="${16+t*368}" y="${height-8}" text-anchor="${t===0?'start':t===1?'end':'middle'}" class="lesson-axis-text">${number(min+(max-min)*t)}</text>`).join('')}</svg>`;
    }
    data = `<details class="lesson-chart-data"><summary>View exact values</summary><ul>${series.map(entry=>graph.labels.map((label,i)=>`<li>${graph.series?esc(entry.name)+' · ':''}${esc(label)}: <strong>${number(entry.values[i])}</strong></li>`).join('')).join('')}</ul></details>`;
  }
  return `<figure class="panel lesson-graph"><figcaption><h2>${esc(graph.title)}</h2>${graph.unit?`<span>${esc(graph.unit)}</span>`:''}</figcaption><label class="mobile-only zoom-chart"><input type="checkbox"> Enlarge chart</label><div class="chart-viewport">${drawing}</div><p class="lesson-graph-reading">${esc(graph.read)}</p><p class="lesson-graph-source">${esc(graph.note)}</p>${data}</figure>`;
}
