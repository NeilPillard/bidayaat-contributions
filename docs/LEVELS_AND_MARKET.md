# Ten levels and Bidayaat Market

The curriculum now contains 150 distinct case slugs, fifteen per numbered level. See SYLLABUS.md for the current three-module sequence and outcomes. The previous 30 lessons retain their slugs and progress compatibility at levels 1, 5, and 10. The additional 70 are explicitly hypothetical exercises with source links explaining the underlying concepts.

| Level | Focus |
| --- | --- |
| 1 | First steps: ownership, diversification, information |
| 2 | Your first investment: budgets, quantities, orders, returns |
| 3 | Reading the market: charts, volatility, volume, comparisons |
| 4 | Making the maths work: compounding, inflation, financial inputs |
| 5 | Understanding businesses: results, margins, payouts, risk |
| 6 | Building a portfolio: allocation, rebalancing, risk budgets |
| 7 | Valuing a business: earnings, cash flow, valuation assumptions |
| 8 | Managing downside: drawdowns, gaps, leverage, liquidity |
| 9 | Thinking in scenarios: probability, expectations, process |
| 10 | Putting it together: advanced valuation and risk |

Numbered levels use the existing 1–10 familiarity field. The database's beginner/intermediate/advanced categories remain compatible: 1–3, 4–6, and 7–10 respectively. Each path filters by its numbered learningLevel. New cases without backend IDs continue to save completion in the current browser per user.

## Historical lesson charts

Eight lessons include historical OHLCV candles and volume, covering three real securities. Raw provider responses are preserved in historical-prices.json and the browser module historical-stock-data.js.

- AAPL: 17 August–4 September 2020, 15 trading observations.
- NFLX: 1–28 April 2022, 19 trading observations.
- NVDA: 3–28 June 2024, 19 trading observations.

Source: Twelve Data historical time-series tool, retrieved 1 December 2026. Prices and volumes use the provider's adjusted share basis. These are static historical windows, not a streaming feed. Dates in the chart are the actual returned dates; requested end dates were not substituted for missing sessions. The NVIDIA chart-reading and volume lessons use the historical observations directly. Other attached historical windows provide context alongside the separately labelled practice calculation.

## Fictional market

The USD simulator begins with 10,000 virtual dollars. Its separate v2 storage key preserves the previous v1 QAR wallet without converting or overwriting it. Simulated progress remains local to the browser.

| Fictional company | Inspiration | Starting reference, USD |
| --- | --- | ---: |
| Mvidia | NVIDIA | 159.71 |
| Pear | Apple | 350.37 |
| Macrosoft | Microsoft | 481.89 |
| Shamazon | Amazon | 257.44 |
| Goggle | Alphabet | 299.72 |
| Mehta | Meta | 646.58 |
| Teslol | Tesla | 418.32 |
| AyyMD | AMD | 450.89 |
| Netflicks | Netflix | 61.53 |
| TeaSMC | TSMC US-listed ADR | 373.82 |

Price source: Longbridge US-market quote snapshot, 1 December 2026 around 09:59:52 America/New_York. Source prices are rounded to integer cents for execution. The data is retained in market-reference.json and market-reference.js. Subsequent prices, volumes, spreads, model earnings and news are fictional. There is no live market-data dependency or exposed API credential in the application.

Each one-second update represents one simulated market minute. Companies differ in volatility and market sensitivity. Price changes combine a market component, shared sector moves, momentum, idiosyncratic noise, occasional jumps, news pressure, and mild long-term reversion toward the starting anchor. Trading regimes change between two-way, risk-on, risk-off, and volatility-spike conditions. News arrives at randomized intervals and can affect competitors differently. A headline's initial price reaction can run against its apparent tone.

Candlestick and line views support 30, 90, and 180 simulated-minute windows. The chart can pause independently from quotes and trading. Bid/ask spreads change with quotes; buys use the ask and sells use the bid, including their effect on cost basis and realized P/L. Portfolio value marks holdings to the latest simulated trade price, so immediate liquidation proceeds can be lower by the bid spread. Market breadth includes unchanged quotes separately. The index is an equal-weighted average of the ten price relatives, starting at 100.

The order model fills whole-share orders immediately at the current simulated bid/ask. It does not model queue position, partial fills, fees, dividends, short selling, or market-data latency. Simulation speed is for learning, not a model of the frequency or magnitude of real intraday returns.

The browser uses Web Locks to serialize state updates and orders across tabs. Catch-up is bounded to 90 simulation steps to avoid excessive processing after a long absence. This is a persistent practice game, not a historical replay or a market forecast.

## Verification

28 automated tests cover all 100 cases, level separation, graph metadata, historical candle ranges, spread-aware trades, cost basis, invalid orders, immutable state, and seeded bidirectional price movement. Browser checks covered level switching and reload persistence, historical stock charts, the market controls, fictional news, virtual buy/sell execution, and a 390px mobile layout. The user’s initial level was restored to level 1 after the checks.
