import {curriculumCases} from './curriculum.js';
import {learningLevels,clampLevel} from './learning-levels.js';

const objectives=[
 ['Explain ownership, income and loss','Match money to a goal and timeframe','Check an offer, issuer and evidence'],
 ['Calculate affordable quantities and all-in costs','Read and manage an order ticket','Track contributions, fills and purchase cost'],
 ['Read dates, OHLC, volume and scales','Compare returns on a consistent basis','Separate observations from forecasts'],
 ['Calculate growth, recovery and annualised returns','Include fees, inflation and reinvestment','Connect cash flow with investment value'],
 ['Read sales, margins and cash collection together','Assess funding, debt dates and cash runway','Separate recurring business results from unusual gains'],
 ['Set allocations around goals and risk capacity','Measure drift, overlap and shared exposures','Apply a repeatable rebalancing and review policy'],
 ['Use consistent earnings, cash and share counts','Bridge enterprise value to equity value','Test the assumptions that drive a valuation'],
 ['Measure leverage, drawdowns and loss capacity','Plan for gaps, halts and unavailable cash','Recognise operational and instrument-specific risks'],
 ['Use probabilities without promising outcomes','Update beliefs with independent evidence','Review forecasts, information value and decision quality'],
 ['Build an evidence-based investment memo','Combine financing, reinvestment and currency scenarios','Connect valuation to position size and downside limits'],
];
const moduleTitles=[
 ['Know what you own','Read beyond the headline','Make a safe first decision'],
 ['Plan and place an order','Track value and ownership','Manage a real order ticket'],
 ['Read the chart inputs','Make fair comparisons','Challenge a chart conclusion'],
 ['Calculate growth and costs','Connect cash and value','Check the full calculation'],
 ['Review investment mechanics','Read business and funding signals','Follow the cash through a business'],
 ['Measure allocation and exposure','Build a review process','Apply a portfolio policy'],
 ['Compare earnings and cash yields','Test per-share assumptions','Build a consistent valuation'],
 ['Measure market and leverage losses','Stress the whole plan','Plan for blocked exits and obligations'],
 ['Weigh outcomes and expectations','Review evidence and judgement','Update and audit your beliefs'],
 ['Connect claims, valuation and risk','Integrate financing and scenarios','Write the investment decision'],
];
export function levelSyllabus(value){
 const level=clampLevel(value),cases=curriculumCases.filter(c=>c.learningLevel===level);
 return{...learningLevels[level-1],objectives:objectives[level-1],prerequisite:level===1?'No investing experience needed.':`Comfortable with Level ${level-1}? Start here, or revisit it any time.`,
 cases,minutes:cases.reduce((sum,c)=>sum+c.content.minutes,0),modules:[
 {title:moduleTitles[level-1][0],description:'Work through the core ideas and the first decisions in this level.',cases:cases.slice(0,5)},
 {title:moduleTitles[level-1][1],description:'Connect the evidence, calculations and assumptions in the next five cases.',cases:cases.slice(5,10)},
 {title:moduleTitles[level-1][2],description:'Decision lab · apply your skills in five new situations with stated trade-offs.',cases:cases.slice(10)},
 ]};
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderSyllabus(level){const plan=levelSyllabus(level);return `<details class="panel path-syllabus"><summary><span>What you’ll learn</span><small>${plan.cases.length} cases · about ${plan.minutes} min</small></summary><div class="syllabus-body"><p>${esc(plan.prerequisite)}</p><ul>${plan.objectives.map(o=>`<li>${esc(o)}</li>`).join('')}</ul><p class="fine">Three modules, in order. You can revisit any decision. Completion records participation; it is not an investing qualification.</p></div></details>`;}
