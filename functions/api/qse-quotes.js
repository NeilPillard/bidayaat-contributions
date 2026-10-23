const SYMBOLS = ['QNBK', 'IQCD', 'ORDS', 'QIBK', 'QGTS', 'CBQK'];
const CACHE_TTL_MS = 15 * 60 * 1000;
let cachedSnapshot;
let cachedUntil = 0;

function quoteFromPayload(symbol, quote) {
  const price = Number(quote.close);
  const previousClose = Number(quote.previous_close ?? quote.close);
  if (!Number.isFinite(price) || price <= 0 || quote.currency !== 'QAR') {
    return { error: { symbol, code: 'invalid_quote', message: 'No valid QAR quote was returned.' } };
  }
  return {
    quote: {
      symbol,
      name: quote.name,
      price,
      changePercent: Number(quote.percent_change ?? 0),
      previousClose,
      currency: quote.currency,
      exchange: quote.exchange,
      marketDate: quote.datetime ?? null,
      marketTimestamp: quote.timestamp ? new Date(Number(quote.timestamp) * 1000).toISOString() : null,
    },
  };
}

async function loadSnapshot(apiKey) {
  const url = new URL('https://api.twelvedata.com/quote');
  url.searchParams.set('symbol', SYMBOLS.map((symbol) => `${symbol}:QE`).join(','));
  url.searchParams.set('format', 'JSON');
  const response = await fetch(url, {
    headers: { Authorization: `apikey ${apiKey}`, Accept: 'application/json' },
  });
  const payload = await response.json();
  if (!response.ok && !Object.values(payload).some((item) => item?.close)) {
    throw new Error('Twelve Data quote service is temporarily unavailable.');
  }

  const quotes = [];
  const errors = [];
  for (const symbol of SYMBOLS) {
    const result = payload[`${symbol}:QE`] ?? payload[symbol];
    if (!result || result.status === 'error') {
      errors.push({
        symbol,
        code: result?.code ?? 'unavailable',
        message: result?.message ?? 'No quote was returned for this symbol.',
      });
      continue;
    }
    const normalized = quoteFromPayload(symbol, result);
    if (normalized.error) errors.push(normalized.error);
    else quotes.push(normalized.quote);
  }
  return { source: 'Twelve Data', fetchedAt: new Date().toISOString(), quotes, errors };
}

export async function onRequestGet({ env }) {
  if (cachedSnapshot && cachedUntil > Date.now()) {
    return Response.json(cachedSnapshot, {
      headers: { 'Cache-Control': `public, max-age=${Math.ceil((cachedUntil - Date.now()) / 1000)}` },
    });
  }
  if (!env.TWELVE_DATA_API_KEY) {
    return Response.json({ error: 'Twelve Data is not configured. Add the TWELVE_DATA_API_KEY server secret.' }, { status: 503 });
  }

  try {
    cachedSnapshot = await loadSnapshot(env.TWELVE_DATA_API_KEY);
    cachedUntil = Date.now() + CACHE_TTL_MS;
    return Response.json(cachedSnapshot, {
      headers: { 'Cache-Control': `public, max-age=${Math.floor(CACHE_TTL_MS / 1000)}, s-maxage=${Math.floor(CACHE_TTL_MS / 1000)}, stale-while-revalidate=300` },
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Twelve Data quotes are temporarily unavailable.' }, { status: 502 });
  }
}
