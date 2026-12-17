import test from 'node:test';
import assert from 'node:assert/strict';
import {renderLevelPicker,renderLevelSelection,completedAtLevel,renderLevelCompletion} from '../public/level-picker.js';
import {curriculumCases} from '../public/curriculum.js';
import {renderCaseStudy} from '../public/case-study.js';
test('level picker has one input and no competing numbered buttons',()=>{
 for(let n=1;n<=10;n++){
  const html=renderLevelPicker({level:n,signed:true});
  assert.equal((html.match(/type="range"/g)||[]).length,1);
  assert.doesNotMatch(html,/select-level|level-ticks/);
  assert.match(html,new RegExp('Open Level '+n));
  assert.match(html,new RegExp('Level '+n+' of 10'));
 }
});
test('completed level has a clear badge and exact next-level action',()=>{
 const cases=curriculumCases.filter(c=>c.learningLevel===1),progress=cases.map(c=>({case_slug:c.slug,is_completed:true}));
 assert.equal(completedAtLevel(curriculumCases,progress,1),15);
 assert.equal(completedAtLevel(curriculumCases,progress,2),0);
 assert.match(renderLevelSelection(1,15),/Completed/);
 assert.match(renderLevelCompletion(1),/Continue to Level 2/);
 assert.match(renderLevelCompletion(10),/Open Bidayaat Market/);
 assert.doesNotMatch(renderLevelCompletion(10),/Level 11/);
 const item=cases.at(-1),props={item,cases,selected:'',attempt:item.content.choices.find(c=>c.isCorrect).id,levelLabel:'Level 1'};
 assert.match(renderCaseStudy({...props,completed:()=>true}),/✓ Level complete/);
 assert.match(renderCaseStudy({...props,completed:()=>true}),/Redo case/);
 assert.doesNotMatch(renderCaseStudy({...props,completed:()=>true}),/Redo for 500 QAR/);
 const replay=renderCaseStudy({...props,attempt:'',selected:'',completed:()=>true});assert.match(replay,/Check my decision/);assert.doesNotMatch(replay,/Right decision/);
 assert.doesNotMatch(renderCaseStudy({...props,completed:()=>false}),/✓ Level complete/);
});

test('key skills follow the slider at every level',()=>{
 for(let level=1;level<=10;level++){
  const html=renderLevelPicker({level});
  assert.ok(html.indexOf('Key skills at this level')>html.indexOf('class="level-slider"'));
  assert.equal((html.match(/Key skills at this level/g)||[]).length,1);
 }
});
