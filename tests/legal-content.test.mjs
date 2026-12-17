import assert from 'node:assert/strict';
import test from 'node:test';
import {renderLegalContent} from '../public/legal-content.js';
test('terms distinguish virtual balances and debts from mandatory legal rights',()=>{
 const html=renderLegalContent('terms');
 assert.match(html,/cannot be withdrawn, redeemed, exchanged/);
 assert.match(html,/do not create a debt/);
 assert.match(html,/liability that cannot lawfully be excluded/);
 assert.match(html,/full legal name/);
 assert.doesNotMatch(html,/cannot sue|fully foolproof|guaranteed immunity|privacy@bidayaat/);
});
test('privacy accurately describes local, provider, classroom, reset and contact limitations',()=>{
 const html=renderLegalContent('privacy');
 for(const text of ['Supabase','Google Fonts','esm.sh','listed institution','authorised Bidayaat administrators','classroom teacher','previous-market backup','no automatic server-side deletion schedule','no verified guardian-consent process','dedicated privacy contact'])assert.ok(html.includes(text),text);
 for(const kind of ['terms','privacy']){
  const page=renderLegalContent(kind),targets=[...page.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
  assert.ok(targets.length>=10);for(const id of targets)assert.ok(page.includes('id="'+id+'"'));
 }
});
test('policies expressly identify Qatar law, Qatar courts and the Qatar privacy framework',()=>{
 const terms=renderLegalContent('terms'),privacy=renderLegalContent('privacy');
 assert.match(terms,/laws of the State of Qatar/);assert.match(terms,/courts of the State of Qatar/);
 assert.match(terms,/non-waivable right/);assert.match(privacy,/Law No\. \(13\) of 2016/);
});
