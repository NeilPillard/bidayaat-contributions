import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {withClassroomStore} from '../lib/classrooms-store.mjs';
import {watchRoom,notifyRoom,connectedStudents} from '../lib/room-events.mjs';
import {report,track,budgetStatus} from '../public/metrics.js';
test('a failed write in a batch cannot change adjacent snapshots or persist',async()=>{
 const dir=await mkdtemp(tmpdir()+'/batch-');
 try{
  const run=op=>withClassroomStore(dir+'/db',op);
  const outcomes=await Promise.allSettled([
   run(db=>db.rooms.push({id:1})),
   run(db=>db.rooms),
   run(db=>{db.rooms.length=0;throw Error('reject');}),
   run(db=>db.rooms.push({id:2})),
   run(db=>db.rooms)
  ]);
  assert.deepEqual(outcomes[1].value,[{id:1}]);
  assert.equal(outcomes[2].status,'rejected');
  assert.deepEqual(await run(db=>db.rooms),[{id:1},{id:2}]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('notification stream carries a refresh signal only and unsubscribes',async()=>{
 const reader=watchRoom('sample',new AbortController().signal).getReader();
 const read=async()=>new TextDecoder().decode((await reader.read()).value);
 assert.equal(await read(),'data: refresh\n\n');
 notifyRoom('sample');
 assert.equal(await read(),'data: refresh\n\n');
 await reader.cancel();notifyRoom('sample');
 assert.ok((await reader.read()).done);
});
test('local metric history is bounded and ignores missing measurements',()=>{
 for(let i=0;i<300;i++)track('latency',i);
 track('latency',NaN);assert.equal(report().latency.count,200);assert.equal(report().latency.p95,289);
});

test('room presence ignores hosts and duplicate tabs and removes disconnected students',async()=>{
 const controller=new AbortController();
 const streams=[null,'a','a','b'].map(id=>watchRoom('presence',controller.signal,id));
 assert.equal(connectedStudents('presence'),2);
 assert.equal(connectedStudents('other'),0);
 await streams[1].cancel();
 assert.equal(connectedStudents('presence'),2);
 await streams[2].cancel();
 assert.equal(connectedStudents('presence'),1);
 controller.abort();
 assert.equal(connectedStudents('presence'),0);
});

test('diagnostics distinguish absent samples, threshold equality and small layout shifts',()=>{
 track('CLS',0.0498);
 const results=budgetStatus({...report(),route:{p95:200},interaction:{p95:149}});
 assert.equal(results.CLS,'within target');
 assert.equal(results.route,'over target');
 assert.equal(results.interaction,'within target');
 assert.equal(results.LCP,'unmeasured');
});

test('a drained local classroom snapshot restores results and holdings to a clean store',async()=>{
 const dir=await mkdtemp(tmpdir()+'/restore-');
 const room={id:'test',results:[{score:815}],holdings:{DEMO:3}};
 try{
  await withClassroomStore(dir+'/live',db=>db.rooms.push(room));
  await copyFile(dir+'/live',dir+'/backup');
  await withClassroomStore(dir+'/live',db=>db.rooms.splice(0));
  await copyFile(dir+'/backup',dir+'/restored');
  assert.deepEqual(await withClassroomStore(dir+'/restored',db=>db.rooms),[room]);
  assert.deepEqual(await withClassroomStore(dir+'/live',db=>db.rooms),[]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
