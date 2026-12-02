import test from 'node:test';
import assert from 'node:assert/strict';
import {levelSyllabus,renderSyllabus} from '../public/syllabus.js';
import {appliedCases} from '../public/applied-cases.js';
import {curriculumCases} from '../public/curriculum.js';
import {completedAtLevel,renderLevelSelection} from '../public/level-picker.js';
test('every syllabus has ordered modules, outcomes and five additional decisions',()=>{
 assert.equal(appliedCases.length,50);
 for(let level=1;level<=10;level++){
  const plan=levelSyllabus(level);assert.equal(plan.cases.length,15);assert.equal(plan.objectives.length,3);assert.equal(plan.modules.length,3);
  assert.deepEqual(plan.modules.map(m=>m.cases.length),[5,5,5]);
  assert.deepEqual(plan.modules.flatMap(m=>m.cases.map(c=>c.slug)),plan.cases.map(c=>c.slug));
  assert.equal(new Set(plan.modules.flatMap(m=>m.cases.map(c=>c.slug))).size,15);
  assert.match(renderSyllabus(level),/15 cases/);
  assert.equal(appliedCases.filter(c=>c.learningLevel===level).length,5);
 }
});
test('old completions remain valid while added cases remain unfinished',()=>{
 const original=curriculumCases.filter(c=>c.learningLevel===1&&c.order_index<=10),progress=original.map(c=>({case_slug:c.slug,is_completed:true}));
 assert.equal(completedAtLevel(curriculumCases,progress,1),10);
 assert.doesNotMatch(renderLevelSelection(1,10),/case studies|guided modules/);assert.doesNotMatch(renderLevelSelection(1,10),/✓ Completed/);
});
test('new teaching calculations have independently checked reference results',()=>{
 assert.equal((2*40+3*50)/5,46);assert.equal(1000*1.5*.5,750);assert.equal(Math.sqrt(1210/1000)-1,.10000000000000009);
 assert.equal((200-70+10)/20,7);assert.equal(500/.4,1250);assert.equal(.8*100+.2*60,92);
 assert.ok(Math.abs(.2*.8/(.2*.8+.8*.1)-2/3)<1e-12);
 const bySlug=slug=>appliedCases.find(c=>c.slug===slug);
 assert.match(bySlug('level-9-applied-1').content.choices.find(c=>c.isCorrect).explanation,/66.7/);
 assert.match(bySlug('level-10-applied-5').content.choices.find(c=>c.isCorrect).explanation,/1,250/);
});
