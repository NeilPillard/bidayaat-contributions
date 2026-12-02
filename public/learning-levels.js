export const learningLevels = [
  {number:1,title:'First steps',description:'Ownership, diversification, and trustworthy information.'},
  {number:2,title:'Your first investment',description:'Budgets, shares, orders, and basic returns.'},
  {number:3,title:'Reading the market',description:'Price charts, volatility, volume, and comparisons.'},
  {number:4,title:'Making the maths work',description:'Growth, fees, inflation, and cash flow.'},
  {number:5,title:'Understanding businesses',description:'Results, margins, dividends, and financial risk.'},
  {number:6,title:'Building a portfolio',description:'Allocations, rebalancing, and risk budgets.'},
  {number:7,title:'Valuing a business',description:'Earnings, cash generation, and valuation assumptions.'},
  {number:8,title:'Managing downside',description:'Drawdowns, liquidity, leverage, and stress tests.'},
  {number:9,title:'Thinking in scenarios',description:'Probabilities, expectations, and decision discipline.'},
  {number:10,title:'Putting it together',description:'Advanced valuation, correlated risks, and judgment.'},
];
export const clampLevel = value => Math.max(1, Math.min(10, Math.round(Number(value) || 1)));
export const difficultyFor = value => clampLevel(value) <= 3 ? 'beginner' : clampLevel(value) <= 6 ? 'intermediate' : 'advanced';
export const learningLevelLabel = value => {const item=learningLevels[clampLevel(value)-1];return `Level ${item.number} · ${item.title}`;};
