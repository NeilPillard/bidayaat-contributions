// Charts use the stated case inputs. Qualitative cases use relationship diagrams
// rather than inventing a historical price series.
const bars = (title, unit, labels, values, note, read) => ({kind:'bar', title, unit, labels, values, note, read});
const flow = (title, labels, note, read) => ({kind:'flow', title, labels, note, read});
const practice = 'Practice figures, not historical share prices.';
const reported = 'Reported figures from the sources linked below.';
const beginner = [
  [['Share ownership','Stock splits'], bars('One investment, divided differently','QAR',['Before split','After split'],[400,400],practice,'Compare the total value of the holding, rather than the number of shares.')],
  [['Diversification','Employer concentration'], bars('Where the retirement savings were invested','% of plan assets',['Enron shares','Other assets'],[63,37],reported,'The larger bar shows how much depended on a single business.')],
  [['Ticker verification','Company research'], flow('A name is only the first check',['Company name','Ticker: ZM','Official issuer & exchange'],'Identity checklist for the video-call business in this case.','Follow all three checks before placing an order.')],
  [['Volatility','Money time horizons'], bars('A bill cannot wait for a recovery','QAR',['Starting money','After a 40% fall'],[100,60],'Illustration only: assume 100 QAR falls 40%. This is not a GameStop price record.','A short-term loss can leave less cash available when a bill is due.')],
  [['Dividend risk','Income planning'], flow('When a payment plan breaks',['Declared dividend','Company under pressure','Dividend cancelled'],'Sequence of BP’s 2010 dividend decision.','A declaration can change; essential spending needs a backup.')],
  [['Forecasts vs results','Expectations'], bars('Expected growth versus the result','Million memberships',['Forecast','Actual'],[2.5,-.2],reported,'Zero separates additions from losses. Read the forecast and actual bars separately.')],
  [['Revenue vs profit','Financial statements'], bars('Profit after the sales','US$ billion',['2022 revenue','2023 revenue','2022 profit','2023 profit'],[198.3,211.9,72.7,72.4],reported+' Rounded.','Compare each measure with the same measure in the other year.')],
  [['Fund fees','Percentage calculations'], bars('Annual cost on 1,000 QAR','QAR',['0.03% fee','1% fee'],[.3,10],practice+' Constant balance for one year.','The bars show money deducted, so a taller bar means a higher cost.')],
  [['Business risk','Funding risk'], flow('How business risks can connect',['Concentrated funding','Withdrawals increase','Cash pressure rises'],'Conceptual relationship based on the Federal Reserve’s SVB review.','Company size does not break the chain between funding and cash needs.')],
  [['Legal risk','Evidence-based decisions'], flow('News can change the business',['Regulatory notice','Potential costs & fixes','Reassess future profits'],'Conceptual relationship; no historical price path is implied.','Trace how the news could affect the business before judging its shares.')],
];
const intermediate = [
  [['Stock splits','Position value'], bars('Price of one share after a split','QAR per share',['Before split','After split'],[400,100],practice,'Read this alongside the change from 3 shares to 12 shares.')],
  [['Concentration','Portfolio loss'], bars('Money exposed to each part','QAR',['One company','Other assets'],[600,400],practice,'Apply the 50% fall only to the affected company’s allocation.')],
  [['Order verification','Ticker identity'], flow('Compare the order with your intention',['Intended: Zoom Video','Ticket: ZOOM · OTC','Official: ZM · Nasdaq'],'The ticket and official listing identify different securities.','Compare names, tickers, and exchanges before submitting.')],
  [['Position sizing','Downside risk'], bars('The speculative position in context','QAR',['Speculation','Other assets'],[100,1900],practice,'The 60% price decline applies to the smaller allocation only.')],
  [['Total return','Dividend accounting'], bars('Three parts of your return','QAR',['Purchase cost','Sale proceeds','Cash dividend'],[100,80,5],practice,'Add the two receipts, then compare the sum with your original cost.')],
  [['Business drivers','Reading results'], bars('What is inside the headline?','Million memberships',['Total net change','Russia impact'],[-.2,-.7],reported,'The Russia impact is included in the total. Remove it to find the remaining change.')],
  [['Profit margins','Ratio analysis'], bars('Sales and profit inputs','US$ billion',['2022 revenue','2023 revenue','2022 profit','2023 profit'],[198.3,211.9,72.7,72.4],reported+' Rounded.','Divide each year’s profit by that year’s revenue to compare margins.')],
  [['Compounding','Fee drag'], {...bars('Two fee paths over five years','QAR balance',['Start','Year 1','Year 2','Year 3','Year 4','Year 5'],Array.from({length:6},(_,i)=>1000*(1.06*.9997)**i),practice+' Assumes 6% annual growth before fees.','Compare the paths with identical growth and different annual deductions.'),kind:'line',series:[{name:'0.03% fee',values:Array.from({length:6},(_,i)=>1000*(1.06*.9997)**i)},{name:'1% fee',values:Array.from({length:6},(_,i)=>1000*(1.06*.99)**i)}]}],
  [['Interest-rate risk','Bond coupons'], bars('Fixed annual payments to compare','QAR per year',['Old bond','New bond'],[2,5],practice+' Same face value, maturity and credit quality.','The old bond’s payment does not rise when the new bond’s coupon rises.')],
  [['Business valuation','Legal risk'], bars('A price change needs context','QAR per share',['Before notice','After notice'],[100,80],practice,'A lower price is visible here; the change in business value still needs investigation.')],
];
const advanced = [
  [['P/E valuation','Split adjustments'], bars('Price and EPS adjust together','Before split = 100',['Old price','New price','Old EPS','New EPS'],[100,25,100,25],practice+' Normalized to compare proportional changes.','Both inputs fall by the same fraction. Compare their ratio, not their units.')],
  [['Correlation','Portfolio stress tests'], flow('Different names, shared exposure',['Oil-price shock','Energy business A','Energy business B'],'Conceptual shared-risk diagram. No numerical return is assumed.','Different company names can still depend on the same economic driver.')],
  [['Information quality','Research discipline'], bars('Years since the last public disclosure','Elapsed years',['2015','2020 order'],[0,5],'The SEC order noted no company public disclosures since 2015.','The disclosure gap raises a research question; it does not provide a valuation.')],
  [['Leverage','Equity losses'], bars('Assets fall while debt stays fixed','QAR',['Initial assets','Later assets','Loan to repay'],[2000,1200,1000],practice,'Subtract the fixed loan from the remaining assets to find your equity.')],
  [['Dividend yield','Forward income'], bars('Past cash versus announced cash','QAR per share',['Last year','Next year'],[5,0],practice,'The past payment feeds the trailing yield; the announcement feeds next year’s plan.')],
  [['Net debt','Balance-sheet analysis'], bars('Borrowings alongside cash','US$ billion',['Gross debt','Cash'],[14.6,6],reported,'Subtract cash from gross debt under the definition used in this case.')],
  [['Earnings risk','Valuation multiples'], bars('Two valuation inputs weaken','Starting level = 100',['Initial EPS','Stress EPS','Initial P/E','Stress P/E'],[100,80,100,100*20/30],practice+' Normalized; EPS and P/E have different units.','Combine both proportional changes to assess the resulting share price.')],
  [['Fee hurdles','After-fee returns'], bars('Compare the annual fee rates','% of assets',['Lower-cost fee','Higher-cost fee'],[.03,1],practice,'Work out the growth needed to leave equal balances after each deduction.')],
  [['Liquidity','Funding stress'], bars('Cash needs versus available resources','Million QAR',['Withdrawals','Cash','Bond proceeds'],[30,10,16],practice,'Add available cash and sale proceeds before comparing them with withdrawals.')],
  [['Expected value','Scenario probabilities'], bars('Possible returns and their likelihoods','Return (%)',['Loss: 30% chance','Gain: 70% chance'],[-40,10],practice+' The probabilities are assumptions.','Weight each return by its stated probability; the most likely result is not the average.')],
];
export function learningVisuals(level, index) {
  const [skills, graph] = ({beginner,intermediate,advanced})[level][index];
  return {skills, graph};
}
