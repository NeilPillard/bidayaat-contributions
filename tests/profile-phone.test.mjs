import test from 'node:test';
import assert from 'node:assert/strict';
import {internationalPhone} from '../public/phone.js';
import {validateProfile} from '../lib/profile-store.mjs';
import {transientNotice} from '../public/transient-notice.js';
import {renderLevelSelection} from '../public/level-picker.js';
import {levelSyllabus} from '../public/syllabus.js';
import {joinPhone,splitPhone,countryCodes} from '../public/country-codes.js';
test('country picker joins numbers and restores a saved country even with shared codes',()=>{
 assert.ok(countryCodes.length>200);
 assert.equal(joinPhone('QA','5555 1234'),'+97455551234');
 assert.deepEqual(splitPhone('+919876543210'),{country:'IN',number:'9876543210'});
 assert.deepEqual(splitPhone('+14165551234','CA'),{country:'CA',number:'4165551234'});
 assert.equal(joinPhone('IN',''),'');assert.throws(()=>joinPhone('UNKNOWN','1234567'));
 const profile={full_name:'Learner',organisation:'',location:'',bio:'',avatar:'',phone:'+97455551234',phone_country:'QA'};
 assert.equal(validateProfile(profile).phone_country,'QA');assert.throws(()=>validateProfile({...profile,phone_country:'IN'}));
});
test('international phone numbers retain their country code, normalise formatting and remain optional',()=>{
 assert.equal(internationalPhone('+974 5555 1234'),'+97455551234');
 assert.equal(internationalPhone('+91 (98765) 43210'),'+919876543210');assert.equal(internationalPhone(''),'');
 for(const value of ['55551234','+012345678','+9','+1234567890123456','+974<script>'])assert.throws(()=>internationalPhone(value));
 const profile={full_name:'Learner',organisation:'',location:'',bio:'',avatar:'',phone:'+974 5555 1234'};
 assert.equal(validateProfile(profile).phone,'+97455551234');assert.equal(validateProfile({...profile,phone:undefined}).phone,'');
});
test('success notices expire, newer messages replace the timer, and unmount cancels it',()=>{
 let sequence=0,cleared=0;const callbacks=new Map();
 const notice=transientNotice(()=>cleared++,{schedule:(fn,delay)=>{assert.equal(delay,3500);callbacks.set(++sequence,fn);return sequence;},cancel:id=>callbacks.delete(id)});
 notice.show();notice.show();assert.equal(callbacks.size,1);assert.equal(callbacks.has(1),false);
 callbacks.get(2)();assert.equal(cleared,1);notice.show();notice.dispose();assert.equal(callbacks.has(3),false);
});
test('slider skills change with each selected level',()=>{
 for(let level=1;level<=10;level++){
  const html=renderLevelSelection(level);assert.match(html,/Key skills at this level/);
  for(const skill of levelSyllabus(level).objectives)assert.ok(html.includes(skill.replaceAll('&','&amp;')));
 }
 assert.notEqual(renderLevelSelection(1),renderLevelSelection(10));
});
