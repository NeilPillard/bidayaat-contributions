import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarket,resetPracticeMarket,portfolioValue} from '../public/market-engine.js';
import {grantCaseRewards,restoreLearningCredits,CASE_REWARD} from '../public/learning-rewards.js';
test('unique completion claims add 500 QAR without counting as trading profit',()=>{
 const initial=createMarket(0,()=>.5),earned=grantCaseRewards(initial,{},['case-a','case-b','case-a'],1);
 assert.equal(CASE_REWARD,50000);assert.equal(earned.amount,100000);assert.equal(earned.market.cash,1100000);
 assert.equal(portfolioValue(earned.market)-earned.market.startingCash,0);
 assert.equal(initial.cash,1000000);assert.deepEqual(earned.market.holdings,initial.holdings);
 const repeated=grantCaseRewards(earned.market,earned.ledger,['case-a','case-b'],2);
 assert.equal(repeated.amount,0);assert.equal(repeated.market.cash,1100000);
 const another=grantCaseRewards(repeated.market,repeated.ledger,['case-b','case-c'],3);
 assert.equal(another.amount,50000);assert.equal(another.market.cash,1150000);
});
test('reset does not allow old case rewards to be claimed again and restore keeps newer rewards',()=>{
 const before=grantCaseRewards(createMarket(0,()=>.5),{},['case-a'],1);
 const reset=resetPracticeMarket(before.market,2,()=>.5);
 assert.equal(reset.cash,1000000);
 assert.equal(grantCaseRewards(reset,before.ledger,['case-a'],3).amount,0);
 const newer=grantCaseRewards(reset,before.ledger,['case-b'],4);
 const restored=restoreLearningCredits(before.market,newer.market);
 assert.equal(restored.cash,1100000);assert.equal(restored.startingCash,1100000);
 assert.equal(grantCaseRewards(restored,newer.ledger,['case-a','case-b'],5).amount,0);
});

test('new replay completions earn again while resubmitting the same run does not',()=>{
 const first=grantCaseRewards(createMarket(0,()=>.5),{},['same-case:run:one'],1);
 const replay=grantCaseRewards(first.market,first.ledger,['same-case:run:one','same-case:run:two'],2);
 assert.equal(replay.amount,50000);assert.equal(replay.market.cash,1100000);
 assert.equal(grantCaseRewards(replay.market,replay.ledger,['same-case:run:two'],3).amount,0);
});
