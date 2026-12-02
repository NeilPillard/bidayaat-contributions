export const investmentOutcomes = {
  a: [
    'The merger broke down before the ink dried. Company A had already borrowed heavily to pay for it. The deal vanished, the bills stayed, and the company shut down with nothing left for shareholders. Your 100 riyals attended a very expensive breakup.',
    'The merger came with a surprise gift. Debt. Lots of it. Company A discovered its new partner’s unpaid bills after the celebration, ran out of cash, and closed with nothing left for shareholders. Your 100 riyals bought the confetti.',
    'Everyone loved the merger announcement. Then an audit found that some of Company A’s biggest customers existed only in a spreadsheet. The company collapsed, leaving its shares worthless. Your 100 riyals invested in the power of imagination.',
    'Company A promised that merging would cut costs. Instead, it spent its cash combining two systems that refused to speak to each other. Customers left, creditors arrived, and shareholders got nothing when it closed. Your 100 riyals funded an IT support ticket.',
    'Regulators blocked the merger. Company A still owed a huge cancellation fee and had already spent its emergency cash preparing for the deal. It shut down with nothing left for shareholders. Your 100 riyals paid for a wedding with no wedding.',
    'The merger created a bigger company with one enormous customer. That customer cancelled its contract. Revenue disappeared, the debts did not, and the business closed with worthless shares. Your 100 riyals learned why one basket is a terrible portfolio.',
  ],
  b: [
    'The failed product suddenly went viral. Plot twist! Company B spent its remaining cash making more, then discovered that every unit needed a recall. The company closed with nothing left for shareholders. Your 100 riyals briefly enjoyed being right.',
    'Company B’s product finally became a bestseller. Unfortunately, it cost more to make than customers paid for it. Every sale made the hole deeper until the company shut down and the shares became worthless. Your 100 riyals sponsored a very popular loss.',
    'A big retailer promised to rescue the failed launch. Company B borrowed heavily to fill the order. Then the retailer cancelled, leaving a warehouse full of products and debts it could not repay. Shareholders got nothing. Your 100 riyals became shelf decoration.',
    'Company B announced a miracle comeback. The sales figures looked fantastic because management had counted returned orders as sales. The audit was less enthusiastic. The company collapsed and the shares became worthless. Your 100 riyals got a masterclass in creative accounting.',
    'The product finally worked. Someone else owned the patent. Company B lost the case, had to stop selling, and ran out of cash. Nothing remained for shareholders when it closed. Your 100 riyals accidentally joined the legal department.',
    'Company B’s replacement product was ready to save the day. Its only supplier went out of business, so there was nothing to ship. The company could not repay its loans and closed with nothing for shareholders. Your 100 riyals bought a coming-soon page.',
  ],
};

export function nextInvestmentOutcome(company, seen = [], random = Math.random) {
  const options = investmentOutcomes[company].map((_, index) => index);
  const history = [...new Set(seen.filter(index => options.includes(index)))];
  const round = history.length === options.length ? [] : history;
  const remaining = options.filter(index => !round.includes(index) && (round.length || index !== history.at(-1)));
  const index = remaining[Math.floor(random() * remaining.length)];
  return {index, seen: [...round, index]};
}
