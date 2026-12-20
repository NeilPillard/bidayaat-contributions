import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const source=relative=>readFile(new URL(`../${relative}`,import.meta.url),'utf8');

test('the first investment keeps the concise choice and restored processing flow',async()=>{
  const [app,landing]=await Promise.all([source('public/bidayaat-app.js'),source('public/landing-market.js')]);
  assert.doesNotMatch(app,/Invest your virtual 100 QAR for 10 days/i);
  assert.match(app,/investmentIntroMarkup/);
  assert.doesNotMatch(landing,/company-icon|landing-company-icon/);
  assert.match(landing,/Continue learning/);
  assert.doesNotMatch(landing,/What happened\?|What can you learn\?/);
});

test('mobile market exposes a primary chart and holds an issued quote for orders',async()=>{
  const market=await source('public/bidayaat-market.js');
  assert.match(market,/class="mobile-market-chart"/);
  assert.match(market,/Open company and trade/);
  assert.match(market,/const quoteTick=state\.tick/);
  assert.match(market,/\{\.\.\.order,quote,quoteTick\}/);
  assert.match(market,/held for up to 60 seconds/i);
});

test('custom questions explain the topic and evidence workflow',async()=>{
  const classroom=await source('public/live-classroom.js');
  for(const copy of ['Results topic','Add visual evidence','Choose a format.','Enter or paste the figures.','Check the student preview.','Paste from Excel or Google Sheets']){
    assert.ok(classroom.includes(copy),copy);
  }
});
