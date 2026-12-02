import { beginnerCases } from './beginner-cases.js';
import {expandedCases} from './expanded-cases.js';
import {appliedCases} from './applied-cases.js';
import { learningVisuals } from './case-visuals.js';

const intermediate = [
  {
    base: 0, slug: 'split-position-value', title: 'More shares, same investment', topic: 'Position value',
    story: 'Apple’s 2020 split gave four shares for each old share. In this practice example, you own 3 shares at 400 QAR each before the split. The split is the only price adjustment. Decide how many shares you own afterwards and what the whole position is worth.',
    facts: [['Before', '3 shares at 400 QAR'], ['Split', '4 new shares for each old share'], ['Assumption', 'No other price movement']],
    prompt: 'Which position correctly accounts for the split?', calculation: '3 × 4 = 12 shares. 400 ÷ 4 = 100 QAR per share. Total = 1,200 QAR.',
    lesson: 'Always multiply the adjusted share count by the adjusted price to check the position value.',
    choices: [
      {id: 'adjust-both', title: '12 shares at 100 QAR', detail: 'Total value of 1,200 QAR.', isCorrect: true, explanation: 'You adjusted both sides of the calculation. The number of shares increased fourfold and the price per share became one quarter, leaving your total holding unchanged.'},
      {id: 'adjust-count-only', title: '12 shares at 400 QAR', detail: 'Total value of 4,800 QAR.', isCorrect: false, explanation: 'This increases the share count without adjusting the price. The split itself does not create that extra 3,600 QAR.'},
    ],
  },
  {
    base: 1, slug: 'concentration-loss-budget', title: 'How much could one company cost you?', topic: 'Portfolio exposure',
    story: 'Enron’s collapse showed the damage of tying savings to one employer. Apply that lesson to a practice portfolio of 1,000 QAR. One company represents 60% of it and then falls 50%. All other investments stay flat. Calculate the portfolio damage before deciding whether this concentration fits your risk limit.',
    facts: [['Portfolio', '1,000 QAR'], ['One-company exposure', '60% = 600 QAR'], ['Stress move', 'Company −50%; other assets unchanged']],
    prompt: 'How much does the whole portfolio lose?', calculation: '600 × 50% = 300 QAR lost. 1,000 − 300 = 700 QAR remaining.',
    lesson: 'Portfolio loss depends on both the size of a price move and how much of your money is exposed to it.',
    choices: [
      {id: 'thirty', title: '300 QAR, or 30% of the portfolio', detail: 'The affected 600 QAR holding halves.', isCorrect: true, explanation: 'Only the 600 QAR position falls. Half of 600 is 300 QAR, leaving a total portfolio of 700 QAR. A large allocation can turn one company’s problem into a large portfolio loss.'},
      {id: 'five', title: '50 QAR, or 5% of the portfolio', detail: 'A 50% company drop is only a small portfolio loss.', isCorrect: false, explanation: 'The loss is applied to 600 QAR, not 100 QAR. You would underestimate the risk by 250 QAR. The practice portfolio ends at 700 QAR.'},
    ],
  },
  {
    base: 2, slug: 'ticker-order-check', title: 'The final check before an order', topic: 'Order verification',
    story: 'The SEC raised name-confusion concerns about Zoom Technologies in 2020. You intend to buy shares in Zoom Video Communications. Your practice order ticket says ZOOM, traded over the counter. The official video-call company information identifies ZM on Nasdaq.',
    facts: [['Your intended business', 'Zoom Video Communications'], ['Ticket on screen', 'ZOOM · OTC'], ['Official listing in the case', 'ZM · Nasdaq']],
    prompt: 'What should you do with this order?',
    lesson: 'Verify the security on the final order ticket as well as during your initial research.',
    choices: [
      {id: 'send', title: 'Submit because the name looks familiar', detail: 'Correct the ticker after buying.', isCorrect: false, explanation: 'The ticket identifies a different security. Buying it first exposes your money to the wrong business, and selling later can involve a loss or a trading restriction.'},
      {id: 'correct', title: 'Stop and correct the security', detail: 'Match the issuer, ticker, and exchange.', isCorrect: true, explanation: 'The mismatch is visible before execution. Stopping the order prevents a known identification error without depending on how either share price moves later.'},
    ],
  },
  {
    base: 3, slug: 'hype-position-sizing', title: 'A small position can still fall hard', topic: 'Position sizing',
    story: 'GameStop’s 2021 trading episode is a reminder that exciting stocks can move sharply. In this practice example, your portfolio is 2,000 QAR. Your risk rule limits any speculative position to 5%. You put 100 QAR into that position; it falls 60% while everything else stays flat.',
    facts: [['Portfolio', '2,000 QAR'], ['Speculative allocation', '100 QAR = 5%'], ['Stress move', 'Position falls 60%']],
    prompt: 'What is the portfolio loss under these assumptions?', calculation: '100 × 60% = 60 QAR. 60 ÷ 2,000 = 3%. Portfolio remaining = 1,940 QAR.',
    lesson: 'A position limit controls the size of the damage, while the investment itself can remain highly risky.',
    choices: [
      {id: 'contained', title: '60 QAR, or 3% of the portfolio', detail: 'The small allocation contains the damage.', isCorrect: true, explanation: 'You applied the 60% decline to the 100 QAR position. The investment falls sharply, but its limited weight makes the portfolio loss 3%.'},
      {id: 'whole', title: '1,200 QAR, or 60% of the portfolio', detail: 'The stock’s decline applies to everything.', isCorrect: false, explanation: 'This applies one position’s return to money invested elsewhere. The stated scenario leaves the other 1,900 QAR unchanged, so the actual practice loss is 60 QAR.'},
    ],
  },
  {
    base: 4, slug: 'dividend-total-return', title: 'Did the dividend cover the price fall?', topic: 'Total return',
    story: 'BP’s 2010 dividend cancellation illustrates why income investors need to examine the whole investment. For this separate practice calculation, a share bought for 100 QAR pays a 5 QAR cash dividend and is then sold for 80 QAR. Ignore fees and taxes.',
    facts: [['Purchase price', '100 QAR'], ['Cash dividend received', '5 QAR'], ['Sale price', '80 QAR']],
    prompt: 'What is your total return?', calculation: '(80 + 5 − 100) ÷ 100 = −15%. You receive 85 QAR in total.',
    lesson: 'Cash distributions and price changes both contribute to total return.',
    choices: [
      {id: 'gain', title: 'A 5% gain', detail: 'I received a dividend.', isCorrect: false, explanation: 'The dividend adds 5 QAR, but the sale loses 20 QAR. Looking only at income hides the net 15 QAR loss.'},
      {id: 'loss', title: 'A 15% loss', detail: 'The dividend only partly offsets the price fall.', isCorrect: true, explanation: 'You receive 80 QAR from selling and 5 QAR in cash. That is 85 QAR against an original cost of 100 QAR, a 15% total loss.'},
    ],
  },
  {
    base: 5, slug: 'netflix-headline-context', title: 'Read beyond the subscriber headline', topic: 'Interpreting reported results',
    story: 'Netflix reported a 0.2 million net membership decline in Q1 2022. Its shareholder letter also said ending paid memberships in Russia reduced the figure by 0.7 million. You are checking what the headline total means for the remaining business.',
    facts: [['Total net change', '−0.2 million'], ['Russia impact', '−0.7 million'], ['Excluding Russia', 'Calculate the remaining net change']],
    prompt: 'What was the net change excluding the Russia impact?', calculation: '−0.2 − (−0.7) = +0.5 million.',
    lesson: 'A total can contain several different drivers. Check the reported breakdown before describing the business trend.',
    choices: [
      {id: 'plus', title: 'A gain of 0.5 million', detail: 'The remaining business added memberships overall.', isCorrect: true, explanation: 'Removing the negative 0.7 million Russia effect from the negative 0.2 million total leaves positive 0.5 million. This still requires comparison with expectations and other business information.'},
      {id: 'minus', title: 'A loss of 0.9 million', detail: 'Add both negative figures together.', isCorrect: false, explanation: 'The Russia impact is already inside the reported total. Adding it again counts the same loss twice. Excluding that impact gives a gain of 0.5 million.'},
    ],
  },
  {
    base: 6, slug: 'microsoft-profit-margin', title: 'How much of each sale became profit?', topic: 'Net profit margin',
    story: 'Use Microsoft’s rounded reported figures. Fiscal 2022 revenue was $198.3 billion and net income was $72.7 billion. Fiscal 2023 revenue was $211.9 billion and net income was $72.4 billion. Compare profit as a share of revenue.',
    facts: [['FY2022', 'Revenue 198.3; net income 72.7'], ['FY2023', 'Revenue 211.9; net income 72.4'], ['Units', 'US$ billions · rounded']],
    prompt: 'What happened to the net profit margin?', calculation: '2022 → 72.7 ÷ 198.3 ≈ 36.7%. 2023 → 72.4 ÷ 211.9 ≈ 34.2%.',
    lesson: 'Margins reveal how much revenue becomes profit and can move differently from sales.',
    choices: [
      {id: 'up', title: 'It rose because revenue rose', detail: 'Higher sales automatically improve the margin.', isCorrect: false, explanation: 'Margin is a ratio. Net income was slightly lower while revenue was higher, so a smaller share of each revenue dollar became net income.'},
      {id: 'down', title: 'It fell from about 36.7% to 34.2%', detail: 'A smaller share of revenue became net income.', isCorrect: true, explanation: 'You divided net income by revenue for each year. That comparison shows why revenue growth alone does not establish an improvement in profitability.'},
    ],
  },
  {
    base: 7, slug: 'fees-five-year-drag', title: 'Five years of small fees', topic: 'Compounding costs',
    story: 'VOO provides a real example of a 0.03% expense ratio. Compare that rate with a hypothetical 1% rate. Start each practice investment at 1,000 QAR and assume a 6% annual return before fees for five years. In this simplified model, each fee is deducted after each year’s growth.',
    facts: [['Starting amount', '1,000 QAR in each option'], ['Before-fee growth', '6% each year for five years'], ['Annual fees', '0.03% versus 1%']],
    prompt: 'Which option ends with more money under this model?', calculation: 'Low fee → 1,000 × [1.06 × 0.9997]^5 ≈ 1,336.22 QAR. High fee → 1,000 × [1.06 × 0.99]^5 ≈ 1,272.64 QAR.',
    lesson: 'An annual fee also removes money that could have earned later returns.',
    choices: [
      {id: 'low', title: 'The 0.03% option', detail: 'It keeps more money invested each year.', isCorrect: true, explanation: 'Both options have identical assumed before-fee growth. The lower annual deduction leaves a larger balance to compound. The ending gap is about 63.58 QAR in this model.'},
      {id: 'same', title: 'Both end with the same amount', detail: 'Fees do not affect compound growth.', isCorrect: false, explanation: 'Fees reduce the balance repeatedly. Even with the same before-fee return, the two annual growth factors differ, so their ending balances differ.'},
    ],
  },
  {
    base: 8, slug: 'bonds-and-rates', title: 'Why an old bond can lose value', topic: 'Interest-rate risk',
    story: 'The Federal Reserve’s SVB review identified exposure to rising interest rates. Consider a simplified bond paying a fixed 2 QAR each year per 100 QAR face value. New comparable bonds now pay 5 QAR. Assume the same credit quality and maturity, with all other factors equal.',
    facts: [['Old bond coupon', '2 QAR per year'], ['New comparable coupon', '5 QAR per year'], ['Assumptions', 'Same maturity and credit quality']],
    prompt: 'What price pressure would you expect on the old bond?',
    lesson: 'A fixed payment becomes less attractive when comparable new investments offer higher payments.',
    choices: [
      {id: 'lower', title: 'Downward pressure on its resale price', detail: 'Buyers need a lower price to accept the smaller payment.', isCorrect: true, explanation: 'The old bond’s cash payment stays fixed. A lower purchase price can make its return more competitive with new bonds. This is one way rising rates create losses for existing bondholders.'},
      {id: 'higher', title: 'An automatic increase in its resale price', detail: 'All older bonds benefit from higher new rates.', isCorrect: false, explanation: 'The old bond does not start paying 5 QAR. Its unchanged, lower payment becomes less competitive under the stated assumptions, creating downward price pressure.'},
    ],
  },
  {
    base: 9, slug: 'legal-risk-position', title: 'A lower price is only half the story', topic: 'Reassessing business risk',
    story: 'Volkswagen’s emissions case shows how legal news can change a business’s risk. In this practice scenario, a company’s share price drops from 100 to 80 QAR after a regulatory notice. You have no estimate yet of legal costs or lost sales.',
    facts: [['Price before notice', '100 QAR'], ['Price after notice', '80 QAR'], ['Missing information', 'Potential costs and effect on future profits']],
    prompt: 'Is the lower price enough to establish a bargain?',
    lesson: 'Compare a price change with a change in business value. A lower price alone cannot establish that the investment became cheap.',
    choices: [
      {id: 'bargain', title: 'Yes, a 20% fall guarantees a bargain', detail: 'The old price tells me the true value.', isCorrect: false, explanation: 'The new information may also reduce the business’s value. Without examining that effect, you cannot know whether the lower price compensates for the new risk.'},
      {id: 'investigate', title: 'Investigate the new costs first', detail: 'Estimate what changed in the business.', isCorrect: true, explanation: 'You identified the missing input. A price discount is meaningful only in relation to a reasoned view of the company’s prospects and risks.'},
    ],
  },
];

const advanced = [
  {
    base: 0, slug: 'split-valuation-multiple', title: 'The split did not make the P/E cheaper', topic: 'Valuation multiples',
    story: 'Apply Apple’s actual four-for-one split mechanism to practice figures. Before the split, a share trades at 400 QAR with earnings per share of 20 QAR. Assume earnings and total company value are unchanged by the split.',
    facts: [['Before split', 'Price 400 QAR; EPS 20 QAR'], ['Split ratio', '4-for-1'], ['Assumption', 'Company earnings unchanged']],
    terms: [['P/E', 'Share price divided by earnings per share.'], ['EPS', 'Earnings attributable to each share.']],
    prompt: 'What is the P/E immediately after the split?', calculation: 'Price → 100 QAR. EPS → 5 QAR. P/E → 100 ÷ 5 = 20, equal to 400 ÷ 20.',
    lesson: 'Adjust per-share earnings along with the share price before comparing valuation multiples.',
    choices: [
      {id: 'five', title: '5 times earnings', detail: 'Divide the new price by the old EPS.', isCorrect: false, explanation: 'This mixes a post-split price with pre-split earnings per share. Both per-share figures change by the same factor.'},
      {id: 'twenty', title: '20 times earnings', detail: 'Both price and EPS are divided by four.', isCorrect: true, explanation: 'You used a consistent share basis. The split changes neither the company’s earnings nor its valuation multiple under the stated assumptions.'},
    ],
  },
  {
    base: 1, slug: 'diversification-stress-test', title: 'Three names, one source of risk', topic: 'Correlated exposure',
    story: 'Enron illustrates concentration in one business. Extend that lesson to a practice portfolio containing three different oil producers, each with one third of your money. Your objective is to reduce dependence on oil prices. Assume all three producers are strongly exposed to the same oil-price shock.',
    facts: [['Holdings', 'Three oil producers'], ['Weights', 'One third in each'], ['Goal', 'Reduce dependence on oil prices']],
    prompt: 'Which change best addresses the stated risk?',
    terms: [['Correlation', 'How investments tend to move together.']],
    lesson: 'Different company names can still share the same economic driver. Diversify the underlying exposures as well as the names.',
    choices: [
      {id: 'fourth', title: 'Add a fourth oil producer', detail: 'More names must remove oil exposure.', isCorrect: false, explanation: 'You reduce reliance on any one producer but retain the common oil-price exposure. The proposed change does not directly solve the stated problem.'},
      {id: 'drivers', title: 'Compare investments with different drivers', detail: 'Examine the whole portfolio’s oil sensitivity.', isCorrect: true, explanation: 'You focused on the shared risk factor. Comparing different business drivers and asset exposures is more relevant to the objective than counting company names.'},
    ],
  },
  {
    base: 2, slug: 'information-before-valuation', title: 'A valuation built on missing information', topic: 'Information quality',
    story: 'In its 2020 Zoom Technologies suspension order, the SEC noted a lack of company public disclosures since 2015 and concerns about confusion with another issuer. Someone presents a precise valuation based on a social-media post and the familiar company name.',
    facts: [['Official concern', 'Adequacy and accuracy of available information'], ['Disclosure gap in the order', 'No company public disclosure since 2015'], ['Proposed evidence', 'An unverified social-media post']],
    prompt: 'What is the most defensible next step?',
    lesson: 'Precise arithmetic cannot repair unreliable inputs. Establish the issuer and information quality before relying on a valuation.',
    choices: [
      {id: 'verify', title: 'Verify issuer identity and reliable financial inputs', detail: 'Delay reliance on the valuation until those checks pass.', isCorrect: true, explanation: 'The weakness is in the evidence feeding the calculation. An exact price target is unhelpful if it values the wrong issuer or uses unsupported figures.'},
      {id: 'precision', title: 'Trust the valuation because it has two decimals', detail: 'A precise number proves the research is sound.', isCorrect: false, explanation: 'Formatting supplies no evidence of accuracy. The regulator identified information problems that a more precise-looking calculation cannot remove.'},
    ],
  },
  {
    base: 3, slug: 'leverage-loss', title: 'A 40% fall, an 80% loss', topic: 'Leverage',
    story: 'Use the volatility seen around meme stocks as context for a separate margin exercise. You contribute 1,000 QAR and borrow 1,000 QAR to buy a 2,000 QAR position. The position falls 40%. Ignore interest, fees, and forced liquidation for this arithmetic exercise.',
    facts: [['Your equity', '1,000 QAR'], ['Borrowed amount', '1,000 QAR'], ['Position after −40%', '1,200 QAR']],
    prompt: 'How much of your original equity remains after repaying the loan?', calculation: 'Assets 1,200 − loan 1,000 = equity 200 QAR. Loss = 800 ÷ 1,000 = 80%.',
    terms: [['Leverage', 'Using borrowed funds to increase exposure.']],
    lesson: 'Debt does not shrink when the asset price falls. Leverage magnifies losses on your own capital.',
    choices: [
      {id: 'sixhundred', title: '600 QAR remains', detail: 'My equity falls by the stock’s 40%.', isCorrect: false, explanation: 'You applied the asset return directly to equity and ignored the fixed loan. The asset loss is 800 QAR, all of which reduces your 1,000 QAR equity.'},
      {id: 'twohundred', title: '200 QAR remains', detail: 'My equity has fallen 80%.', isCorrect: true, explanation: 'You first valued the assets and then deducted the unchanged debt. In a real margin account, liquidation requirements can act before this endpoint.'},
    ],
  },
  {
    base: 4, slug: 'trailing-yield-trap', title: 'The yield that used yesterday’s dividend', topic: 'Forward income assumptions',
    story: 'BP cancelled a declared dividend during the 2010 oil-spill crisis. In a practice screen, a stock price is 50 QAR and last year’s annual dividend was 5 QAR, displaying a 10% trailing yield. Management now announces no dividend for the next year. Assume the announcement remains in force.',
    facts: [['Share price', '50 QAR'], ['Last year’s dividend', '5 QAR per share'], ['Announced next-year dividend', '0 QAR']],
    prompt: 'What dividend income should your next-year plan assume?', calculation: 'Trailing yield = 5 ÷ 50 = 10%. Announced next-year cash dividend = 0 QAR.',
    lesson: 'A trailing yield describes past distributions relative to today’s price. Forecast income requires a forward-looking payout assumption.',
    choices: [
      {id: 'zero', title: 'Zero dividend income under the announcement', detail: 'The trailing 10% does not fund next year’s spending.', isCorrect: true, explanation: 'You separated the historical screen calculation from the stated future payout. The announcement supplies the relevant cash-flow assumption for this exercise.'},
      {id: 'five', title: '5 QAR per share because the screen says 10%', detail: 'The trailing yield overrides the announcement.', isCorrect: false, explanation: 'The screen uses the previous year’s payment. It cannot make a cancelled future payout occur, so this plan includes cash that the case says will not be paid.'},
    ],
  },
  {
    base: 5, slug: 'netflix-net-debt', title: 'Cash on hand is only half the balance sheet', topic: 'Net debt',
    story: 'Netflix’s Q1 2022 letter reported $14.6 billion of gross debt and $6.0 billion of cash. You are assessing financing exposure before relying on the cash balance alone.',
    facts: [['Gross debt', 'US$14.6 billion'], ['Cash', 'US$6.0 billion'], ['Metric to calculate', 'Gross debt less cash']],
    prompt: 'What is net debt using these reported figures?', calculation: '14.6 − 6.0 = US$8.6 billion net debt.',
    terms: [['Net debt', 'Debt less cash, using the stated definition.']],
    lesson: 'Cash and borrowings need to be read together. Net debt is one input, alongside cash generation, repayment dates, and financing terms.',
    choices: [
      {id: 'netcash', title: 'US$6.0 billion of net cash', detail: 'Ignore the borrowings because cash is available.', isCorrect: false, explanation: 'That labels the cash balance as if no debt existed. Gross debt exceeds the cash balance in the reported figures.'},
      {id: 'netdebt', title: 'US$8.6 billion of net debt', detail: 'Debt exceeds cash by that amount.', isCorrect: true, explanation: 'You subtracted cash from gross debt. This quantifies financing exposure without treating the cash balance alone as proof of safety.'},
    ],
  },
  {
    base: 6, slug: 'earnings-and-multiple', title: 'Two forces can pull a valuation down', topic: 'Earnings and valuation',
    story: 'Microsoft’s reported results illustrate why revenue and net income must be distinguished. Now use a separate practice valuation: a company earns 10 QAR per share and trades at 30 times earnings. In a stress scenario, EPS falls to 8 QAR and the market pays 20 times earnings.',
    facts: [['Starting price', '10 QAR EPS × 30 = 300 QAR'], ['Stress EPS', '8 QAR'], ['Stress P/E', '20']],
    prompt: 'What price follows from the stress assumptions?', calculation: 'Stress price = 8 × 20 = 160 QAR. Decline = (300 − 160) ÷ 300 ≈ 46.7%.',
    lesson: 'A change in earnings and a change in the valuation multiple can compound. Test both when assessing downside.',
    choices: [
      {id: 'twoforty', title: '240 QAR, a 20% fall', detail: 'Only apply the earnings decline.', isCorrect: false, explanation: 'This keeps the original 30-times multiple even though the scenario explicitly reduces it to 20. It understates the combined downside.'},
      {id: 'onesixty', title: '160 QAR, about a 46.7% fall', detail: 'Apply both lower EPS and the lower multiple.', isCorrect: true, explanation: 'You multiplied the stressed earnings by the stressed multiple. The calculation captures both changes instead of examining only one driver.'},
    ],
  },
  {
    base: 7, slug: 'fee-break-even', title: 'How much must the expensive fund outperform?', topic: 'After-fee comparisons',
    story: 'Compare a 0.03% annual fee with a hypothetical 1% fee. The lower-cost option earns 6% before fees. Use the simplified convention that each fee is deducted from the year-end balance. Work out the higher-cost option’s before-fee return needed to match the same ending wealth.',
    facts: [['Low-cost before-fee return', '6%'], ['Low-cost fee', '0.03%'], ['High-cost fee', '1%']],
    prompt: 'Approximately what before-fee return must the 1% option earn?', calculation: '(1 + r) × 0.99 = 1.06 × 0.9997. r ≈ 7.04%, about 1.04 percentage points above 6%.',
    lesson: 'Compare after-fee wealth under the same cost convention. A higher-cost strategy needs enough extra performance to cover its extra drag.',
    choices: [
      {id: 'seven', title: 'About 7.04%', detail: 'Approximately 1.04 percentage points of extra return.', isCorrect: true, explanation: 'You solved for equal ending wealth after each fee. The calculation establishes a break-even hurdle, without assuming the more expensive option can deliver it.'},
      {id: 'six', title: 'Exactly 6%', detail: 'Equal before-fee returns are enough.', isCorrect: false, explanation: 'With identical before-fee returns, the 1% deduction leaves less. It needs a higher before-fee return to match the lower-cost option under this model.'},
    ],
  },
  {
    base: 8, slug: 'bond-liquidity-stress', title: 'A loss becomes urgent when cash runs out', topic: 'Liquidity stress',
    story: 'The SVB review highlighted the combination of interest-rate and funding risks. In this simplified bank scenario, immediate withdrawals are 30 million QAR, cash is 10 million QAR, and the only available asset sale is a bond portfolio worth 16 million QAR at current market prices. Ignore other funding sources.',
    facts: [['Immediate withdrawals', '30 million QAR'], ['Cash available', '10 million QAR'], ['Bond sale proceeds', '16 million QAR']],
    prompt: 'Can the bank meet all immediate withdrawals under these assumptions?', calculation: 'Cash plus sale proceeds = 10 + 16 = 26 million QAR. Funding shortfall = 30 − 26 = 4 million QAR.',
    terms: [['Liquidity', 'The ability to meet payments when they become due.']],
    lesson: 'Accounting values and eventual repayments do not by themselves provide cash today. Stress tests need payment timing and realizable sale values.',
    choices: [
      {id: 'shortfall', title: 'No, there is a 4 million QAR shortfall', detail: 'Available immediate funds total 26 million QAR.', isCorrect: true, explanation: 'You used cash available now and the actual assumed sale proceeds. Those funds are insufficient for the withdrawals, showing how losses and funding pressure interact.'},
      {id: 'enough', title: 'Yes, owning bonds means enough cash', detail: 'The withdrawal timing does not matter.', isCorrect: false, explanation: 'Bonds are not the same as immediately available cash at their face value. The case specifies only 16 million QAR of sale proceeds, leaving a 4 million QAR gap.'},
    ],
  },
  {
    base: 9, slug: 'legal-risk-expected-value', title: 'The average return hides the painful outcome', topic: 'Scenario analysis',
    story: 'Use Volkswagen’s legal-risk episode as context for a hypothetical two-outcome investment. A position costs 1,000 QAR. Your research assumptions assign a 30% chance to a 40% loss and a 70% chance to a 10% gain. These probabilities and returns are practice assumptions, not estimates of Volkswagen’s historical returns.',
    facts: [['Adverse scenario', '30% chance of −40%'], ['Favourable scenario', '70% chance of +10%'], ['Position size', '1,000 QAR']],
    prompt: 'What is the probability-weighted return?', calculation: '0.30 × (−40%) + 0.70 × 10% = −5%. Expected ending value = 950 QAR; adverse ending value = 600 QAR.',
    lesson: 'A likely gain can be outweighed by a less likely, much larger loss. Expected value also leaves the size of each possible loss important.',
    choices: [
      {id: 'plus', title: '+10%, because the gain is more likely', detail: 'Use the most likely result as the average.', isCorrect: false, explanation: 'This ignores the magnitude and probability of the adverse outcome. A 70% chance of a gain does not make the weighted expected return positive.'},
      {id: 'minus', title: '−5%, or an expected 50 QAR loss', detail: 'Weight each possible return by its probability.', isCorrect: true, explanation: 'The adverse contribution is −12 percentage points and the favourable contribution is +7, producing −5%. The actual outcome in this model would be one scenario, rather than the average itself.'},
    ],
  },
];

function levelCases(level, definitions) {
  return definitions.map((definition, index) => {
    const original = beginnerCases[definition.base].content;
    const {base, slug, title, topic, ...content} = definition;
    return {
      slug, title, topic, difficulty: level, order_index: index + 1, is_published: true, builtIn: true,
      content: {kind: 'historical', company: original.company, year: original.year, sources: original.sources, terms: [], minutes: level === 'advanced' ? 6 : 4, ...content},
    };
  });
}

const originalCases = [...beginnerCases, ...levelCases('intermediate', intermediate), ...levelCases('advanced', advanced)].map(item => ({...item, learningLevel:({beginner:1,intermediate:5,advanced:10})[item.difficulty],content:{...item.content, ...learningVisuals(item.difficulty, item.order_index - 1), stockSymbol: item.content.company === 'Apple' ? 'AAPL' : item.content.company === 'Netflix' ? 'NFLX' : undefined}}));

export const curriculumCases = [...originalCases, ...expandedCases, ...appliedCases].sort((a,b)=>a.learningLevel-b.learningLevel || a.order_index-b.order_index);

export function withCurriculum(remoteCases) {
  const bySlug = new Map(remoteCases.map(item => [item.slug, item]));
  return curriculumCases.map(item => ({...item, id: bySlug.get(item.slug)?.id}));
}


// These two lessons use the historical stock chart itself as their evidence.
const chartReading=curriculumCases.find(c=>c.slug==='level-3-1');
Object.assign(chartReading.content, {
 company:'NVIDIA',year:'June 2024',scenarioType:'historical',
 story:'NVIDIA’s provider-adjusted daily closing price rose from QAR 418.60 on 3 June 2024 to QAR 449.69 on 28 June. The chart also shows pullbacks within that window. No valuation model or future forecast is supplied. Read the historical candles before deciding what the chart establishes.',
 prompt:'What does this historical stock chart establish?',
 facts:[['First closing price','QAR 418.60 · 3 June 2024'],['Last closing price','QAR 449.69 · 28 June 2024'],['Scope','Past trades, not a forecast']],
 stockSymbol:'NVDA',stockIsEvidence:true,
 sources:[{label:'Twelve Data · historical daily OHLCV methodology',url:'https://twelvedata.com/docs#time-series'},...chartReading.content.sources],
 choices:[{id:'reasoned',title:'Prices rose in this window; the next return is uncertain',detail:'Historical observations describe what happened.',isCorrect:true,explanation:'The closes show an increase of about 7.43% over the selected window. The intervening candles show that the path was not a straight rise. Neither the past gain nor the candle shapes guarantee the next return.'},{id:'reconsider',title:'The next trading day must close above QAR 449.69',detail:'Assume the recent direction guarantees the next move.',isCorrect:false,explanation:'The next observation is not in this historical data. Extrapolating a guarantee from a past rise adds an assumption the chart does not support.'}],
 lesson:'Read prices, dates, scale, and volatility from a chart. Keep claims about future returns separate from those observations.',
});
const volumeReading=curriculumCases.find(c=>c.slug==='level-3-4');
Object.assign(volumeReading.content, {
 company:'NVIDIA',year:'June 2024',scenarioType:'historical',stockSymbol:'NVDA',stockIsEvidence:true,
 story:'The historical NVIDIA series below reports 294,335,100 shares traded on 18 June 2024 and 655,484,700 on 21 June, on the provider’s adjusted basis. Use the volume bars and exact-values table to compare activity. The data does not identify investors’ motives.',
 prompt:'Which description is supported by the volume observations?',
 facts:[['18 June volume','294,335,100 shares'],['21 June volume','655,484,700 shares'],['Comparison','Same security, same provider-adjusted basis']],
 sources:[{label:'Twelve Data · historical daily OHLCV methodology',url:'https://twelvedata.com/docs#time-series'},...volumeReading.content.sources],
 choices:[{id:'reasoned',title:'21 June volume was about 2.23 times 18 June volume',detail:'Activity rose; a subsequent gain is not guaranteed.',isCorrect:true,explanation:'655,484,700 divided by 294,335,100 is about 2.23. This quantifies the increase in trading activity, while leaving the motives and next return undetermined.'},{id:'reconsider',title:'Higher volume guarantees the next price will rise',detail:'Treat trading activity as a one-way forecast.',isCorrect:false,explanation:'Volume counts shares exchanged and does not establish that the next trade will occur at a higher price. Each transaction involves both a buyer and a seller.'}],
 lesson:'Compare volume over explicit dates and consistent share units. More activity alone cannot guarantee a higher next price.',
});
