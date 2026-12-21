import {renderStockLessonChart} from './stock-lesson-chart.js';
import {renderCaseGraph} from './case-graph.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function renderCaseStudy({item, saved=false, cases, completed, selected, attempt, levelLabel, backAction='path', backLabel='Back to path'}) {
  const content = item.content;
  const index = cases.findIndex(entry => entry.slug === item.slug);
  const answer = content.choices.find(choice => choice.id === attempt);
  const correct = content.choices.find(choice => choice.isCorrect);
  const next = cases[index + 1];
  const done=cases.filter(c=>completed(c.slug)||(answer?.isCorrect&&c.slug===item.slug)).length;
  const finalLevel = !item.classroom && item.learningLevel===10;
  return `<section class="lesson-page practice-case"><div class="container">
    <header class="lesson-page-heading"><div><p class="eyebrow">${esc(levelLabel)} · Case study ${index + 1} of ${cases.length}</p><h1>${esc(item.title)}</h1>${item.classroom?'':`<button class="lesson-save" aria-pressed="${saved}" data-action="save-study">${saved?'Saved · Remove':'Save case'}</button>`}</div><button class="btn btn-outline btn-small" data-action="${esc(backAction)}">${esc(backLabel)}</button></header>
    <div class="lesson-page-grid">
      <section class="panel lesson-decision" aria-label="Case study and decision">
        <div class="lesson-intro"><p class="lesson-event">${esc(content.company)} · ${esc(content.year)} · ${content.minutes} min</p>
        <details class="lesson-extra" ${typeof matchMedia==='undefined'||!matchMedia('(max-width:760px)').matches?'open':''}><summary>Skills</summary><div class="lesson-skills"><h2>Skills you’ll learn</h2><ul>${(content.skills || [item.topic]).map(skill => `<li>${esc(skill)}</li>`).join('')}</ul></div></details>
        <p class="lesson-story">${esc(content.story)}</p>
        </div>
        <section class="case-evidence" aria-label="Evidence for your decision">
          <section class="lesson-facts"><h2>Facts to use</h2><dl>${content.facts.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section>
        ${content.stockSymbol&&!content.stockIsEvidence?`<details class="lesson-extra supplemental-history"><summary>Historical price chart</summary>${renderStockLessonChart(content.stockSymbol)}</details>`:renderStockLessonChart(content.stockSymbol)}${content.stockIsEvidence ? '' : renderCaseGraph(content.graph)}
        </section>
        <div class="lesson-decision-area"><h2 class="lesson-question" id="practice-prompt">${esc(content.prompt)}</h2>
        ${answer ? `<div class="lesson-answer ${answer.isCorrect ? 'is-correct' : 'is-incorrect'}">
          <p class="lesson-feedback-label">${answer.isCorrect ? '✓ Decision checked' : 'Review your reasoning'}</p><h3 id="case-outcome" tabindex="-1">${answer.isCorrect ? 'Right decision' : 'Let’s look at that again'}</h3>
          ${!item.classroom?`<div class="study-progress"><progress aria-label="Cases completed in this level" value="${done}" max="${cases.length}"></progress><span>${done} of ${cases.length} complete</span></div>`:''}
          <p class="lesson-chosen">You chose ${esc(answer.title)}</p>
          <p><strong>Key takeaway</strong> · ${esc(answer.explanation)}</p>
          ${content.calculation ? `<div class="lesson-calculation"><strong>Work it through</strong><p>${esc(content.calculation)}</p></div>` : ''}
          ${!answer.isCorrect ? `<p class="lesson-correction"><strong>The better choice</strong> ${esc(correct.title)}</p>` : ''}
          ${answer.isCorrect&&!next&&!item.classroom&&cases.every(c=>c.slug===item.slug||completed(c.slug))?`<div class="lesson-level-finished"><strong>✓ Level complete</strong><p>You’ve completed all ${cases.length} case studies in this level. ${finalLevel?'Review any level on your learning path.':'Your next level is ready on your learning path.'}</p></div>`:''}<div class="lesson-takeaway"><strong>What to remember</strong><p>${esc(content.lesson)}</p></div>
          <button class="btn ${answer.isCorrect ? 'btn-primary' : 'btn-outline'}" data-action="${answer.isCorrect ? (next ? 'next-case' : backAction) : 'retry-case'}" ${answer.isCorrect ? `data-value="${esc(next?.slug || '')}"` : ''}>${answer.isCorrect ? (next ? 'Continue to next case' : item.classroom ? 'Back to classroom' : 'Return to learning path') : 'Try this decision again'}</button>${answer.isCorrect?`<button class="btn btn-outline lesson-redo" data-action="redo-case">Redo case</button>`:''}
        </div>` : `<div class="lesson-choices" role="group" aria-labelledby="practice-prompt">${content.choices.map(choice => `<button class="choice" data-action="choose" data-value="${esc(choice.id)}" aria-pressed="${selected === choice.id}"><span class="choice-radio" aria-hidden="true"></span><span><b>${esc(choice.title)}</b><small>${esc(choice.detail)}</small></span></button>`).join('')}</div><button class="btn btn-primary lesson-submit" data-action="submit-choice" ${selected ? '' : 'disabled'}>Check my decision</button>`}
        </div>
      </section>
      <aside class="lesson-information" aria-label="References and case navigation">
        ${(content.terms || []).length ? `<details class="lesson-detail"><summary>Key terms</summary><dl>${content.terms.map(([term, definition]) => `<div><dt>${esc(term)}</dt><dd>${esc(definition)}</dd></div>`).join('')}</dl></details>` : ''}
        ${content.sources.length ? `<details class="lesson-detail"><summary>Sources and context</summary><p>${content.scenarioType === 'practice' ? 'This is a hypothetical exercise. The sources explain the underlying concepts; the scenario figures are practice assumptions.' : 'The event comes from the sources below. QAR exercises use the assumptions stated in the case.'}</p><ul>${content.sources.map(source => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a></li>`).join('')}</ul></details>` : ''}
        <details class="lesson-detail"><summary>${item.classroom?'Classroom assignments':'Cases in this level'}</summary><nav aria-label="Case sequence">${cases.map((entry, position) => `<button class="lesson-sequence-link ${entry.slug === item.slug ? 'is-current' : ''}" data-action="open-case" data-value="${esc(entry.slug)}" ${entry.slug === item.slug ? 'aria-current="page"' : ''}><span>${position + 1}</span>${esc(entry.title)}${completed(entry.slug) ? '<small>Completed</small>' : ''}</button>`).join('')}</nav></details>
      </aside>
    </div>
  </div></section>`;
}
