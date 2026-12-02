import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrderProcessing,ORDER_PROCESSING_DURATION,limitSellQuantity} from '../public/order-processing.js';
test('orders wait 5.5 seconds and cancellation prevents completion',async()=>{
 let callback,cleared=0,completed=false;
 const pending=createOrderProcessing({schedule:(fn,ms)=>{assert.equal(ms,5500);callback=fn;return 1;},clear:()=>cleared++});
 const first=pending.start().then(result=>completed=result);
 await Promise.resolve();assert.equal(completed,false);pending.cancel();await first;assert.equal(completed,false);assert.equal(cleared,1);
 const second=pending.start();callback();assert.equal(await second,true);assert.equal(ORDER_PROCESSING_DURATION,5500);
});

test('sell quantity never exceeds the owned position',()=>{
 assert.equal(limitSellQuantity('7',6),'6');assert.equal(limitSellQuantity('1000',6),'6');
 assert.equal(limitSellQuantity('6',6),'6');assert.equal(limitSellQuantity('3',6),'3');
 assert.equal(limitSellQuantity('1',0),'0');assert.equal(limitSellQuantity('',6),'');assert.equal(limitSellQuantity('-1',6),'1');
});
