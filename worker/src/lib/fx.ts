import { cacheSet, cacheGet } from './cache';

type Fx = { rate: number; asOf: number };
export async function exchangeRate(): Promise<Fx> {
  const cached = cacheGet<Fx>('fx_quote');
  if (cached) return cached;
  const res = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/INR%3DX?interval=1m&range=1d', {
    headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error('FX feed unavailable');
  const data = await res.json() as {chart:{result:{meta:{regularMarketPrice:number;regularMarketTime:number}}[]}};
  const meta = data.chart.result[0].meta;
  const quote = {rate:meta.regularMarketPrice, asOf:meta.regularMarketTime * 1000};
  if (!(quote.rate > 0 && quote.asOf > Date.now() - 4 * 86400000)) throw new Error('Missing recent INR rate');
  cacheSet('fx_quote',quote,30);
  return quote;
}

export async function getLiveUsdInr(): Promise<number> {
  return (await exchangeRate()).rate;
}
