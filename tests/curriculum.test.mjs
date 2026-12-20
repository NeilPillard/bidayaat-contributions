import assert from 'node:assert/strict';
import test from 'node:test';
import {curriculumCases, withCurriculum} from '../public/curriculum.js';
import {renderCaseStudy} from '../public/case-study.js';

test('each level has fifteen ordered cases with one correct answer and sources', () => {
  assert.equal(new Set(curriculumCases.map(item => item.slug)).size, 150);
  for (const level of Array.from({length:10},(_,i)=>i+1)) {
    const cases = curriculumCases.filter(item => item.learningLevel === level);
    assert.equal(cases.length, 15);
    assert.deepEqual(cases.map(item => item.order_index), Array.from({length:15},(_,i)=>i+1));
    for (const item of cases) {
      assert.equal(item.content.choices.filter(choice => choice.isCorrect).length, 1);
      assert.equal(new Set(item.content.choices.map(choice => choice.id)).size, item.content.choices.length);
      assert.ok(item.content.facts.length >= 3);
      assert.ok(item.content.sources.length > 0);
      assert.ok(item.content.sources.every(source => new URL(source.url).protocol === 'https:'));
      assert.ok(item.content.choices.every(choice => choice.explanation.length > 40));
    }
  }
});

test('cloud case IDs are reused without dropping the bundled curriculum', () => {
  const cases = withCurriculum([{slug:curriculumCases[0].slug,id:'existing-case-id'}]);
  assert.equal(cases.length, 150);
  assert.equal(cases[0].id, 'existing-case-id');
  assert.equal(cases[1].id, undefined);
});

test('case feedback distinguishes the selected right and wrong answers', () => {
  const item = curriculumCases[0];
  const props = {item,cases:curriculumCases.filter(entry => entry.learningLevel === 1),completed:()=>false,selected:'',levelLabel:'New to investing'};
  const wrong = renderCaseStudy({...props,attempt:item.content.choices.find(choice => !choice.isCorrect).id});
  assert.match(wrong, /Let’s look at that again/);
  assert.match(wrong, /Try this decision again/);
  const right = renderCaseStudy({...props,attempt:item.content.choices.find(choice => choice.isCorrect).id});
  assert.match(right, /Right decision/);
  assert.match(right, /Continue to next case/);
  assert.doesNotMatch(right, /Try this decision again/);
});

test('the compound-fee example uses correctly rounded ending balances', () => {
  const low = 1000 * (1.06 * .9997) ** 5;
  const high = 1000 * (1.06 * .99) ** 5;
  assert.equal(low.toFixed(2), '1336.22');
  assert.equal(high.toFixed(2), '1272.64');
  assert.equal((low-high).toFixed(2), '63.58');
  const item = curriculumCases.find(entry => entry.slug === 'fees-five-year-drag');
  assert.match(item.content.calculation, /1,272.64/);
  assert.match(item.content.choices[0].explanation, /63.58/);
});

test('every case has specific skills and a valid, labelled learning graph', () => {
  for (const item of curriculumCases) {
    const {skills, graph} = item.content;
    assert.equal(skills.length, 2, item.slug);
    assert.ok(skills.every(skill => skill.length > 3));
    assert.ok(graph.title && graph.note && graph.read, item.slug);
    assert.ok(graph.labels.length >= 2);
    if (graph.kind !== 'flow') {
      assert.ok(graph.unit);
      for (const series of graph.series || [{values:graph.values}]) {
        assert.equal(series.values.length, graph.labels.length, item.slug);
        assert.ok(series.values.every(Number.isFinite), item.slug);
      }
    }
    const html = renderCaseStudy({item,cases:curriculumCases.filter(c=>c.learningLevel===item.learningLevel),completed:()=>false,selected:'',attempt:'',levelLabel:item.difficulty});
    assert.match(html, /Skills you’ll learn/);
    assert.match(html, /<svg[^>]+role="img"/);
    assert.doesNotMatch(html, /NaN|undefined/);
    if (!item.content.stockIsEvidence) assert.ok(html.includes(graph.title.replace(/&/g,'&amp;')));
  }
});

test('signed charts keep losses on the negative side of the zero axis', () => {
  const item = curriculumCases.find(c=>c.slug==='netflix-expectations');
  const html = renderCaseStudy({item,cases:[item],completed:()=>false,selected:'',attempt:'',levelLabel:'New to investing'});
  assert.match(html, /lesson-zero-line/);
  assert.match(html, /is-negative/);
  assert.match(html, /View exact values/);
});

test('all 150 cases render every right/wrong outcome and finish each level safely',()=>{
 for(const item of curriculumCases){
  const cases=curriculumCases.filter(c=>c.learningLevel===item.learningLevel);
  for(const choice of item.content.choices){
   const html=renderCaseStudy({item,cases,completed:()=>false,selected:choice.id,attempt:choice.id,levelLabel:item.difficulty});
   assert.doesNotMatch(html,/NaN|undefined/,item.slug);
   assert.match(html,choice.isCorrect?/Right decision/:/Let’s look at that again/,item.slug);
   assert.ok(html.includes(choice.explanation.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')),item.slug);
   if(!choice.isCorrect)assert.match(html,/Try this decision again/,item.slug);
   if(choice.isCorrect&&item.order_index<15)assert.match(html,/Continue to next case/,item.slug);
   if(choice.isCorrect&&item.order_index===15)assert.doesNotMatch(html,/Continue to next case/,item.slug);
  }
 }
});

test('all practice cases surface evidence before choices and wait for a deliberate selection',()=>{
 for(const item of curriculumCases){
  const cases=curriculumCases.filter(c=>c.learningLevel===item.learningLevel);
  const view=selected=>renderCaseStudy({item,cases,completed:()=>false,selected,attempt:'',levelLabel:'Practice'});
  const html=view('');
  const facts=html.indexOf('Facts to use');
  assert.ok(facts>0&&facts<html.indexOf('id="practice-prompt"'),item.slug);
  assert.match(html,/data-action="submit-choice" disabled/);
  assert.equal((html.match(/data-action="choose"/g)||[]).length,item.content.choices.length);
  const picked=view(item.content.choices[0].id);
  assert.equal((picked.match(/aria-pressed="true"/g)||[]).length,1);
  assert.doesNotMatch(picked,/data-action="submit-choice" disabled/);
 }
});
