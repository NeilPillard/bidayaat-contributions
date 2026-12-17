import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarket,resetPracticeMarket,portfolioValue} from '../public/market-engine.js';
import {grantCaseRewards,restoreLearningCredits,completionClaimId,CASE_REWARD} from '../public/learning-rewards.js';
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

test('a case earns once per market round and earns again only after a reset and new completion',()=>{
 const initial=createMarket(0,()=>.5),firstId=completionClaimId('same-case',initial.rewardRound,false);
 const first=grantCaseRewards(initial,{},[firstId],1);
 assert.equal(completionClaimId('same-case',0,true),null);
 assert.equal(grantCaseRewards(first.market,first.ledger,[firstId],2).amount,0);
 const reset=resetPracticeMarket(first.market,3,()=>.5);
 assert.equal(reset.rewardRound,1);assert.equal(reset.cash,1000000);
 assert.equal(grantCaseRewards(reset,first.ledger,[firstId],4).amount,0);
 const newId=completionClaimId('same-case',reset.rewardRound,true);
 const second=grantCaseRewards(reset,first.ledger,[firstId,newId],5);
 assert.equal(second.amount,50000);assert.equal(second.market.cash,1050000);
 assert.equal(grantCaseRewards(second.market,second.ledger,[newId],6).amount,0);
 const next=resetPracticeMarket(second.market,7,()=>.5);
 assert.equal(next.rewardRound,2);
 assert.notEqual(completionClaimId('same-case',2,true),newId);
});
