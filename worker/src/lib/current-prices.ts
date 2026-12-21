import { getAsset, getCryptoPrices } from './market';

const currentQuestion = /\b(today|current|latest|now|live|right now|as of|aaj)\b/i;
const quoteQuestion = /\b(price|prices|rate|rates|quote|quotes|value|cost|trading at)\b/i;
const fuelQuestion = /\b(petrol|gasoline|diesel|cng|fuel)\b/i;

export function needsCurrentPrice(query: string) {
  return fuelQuestion.test(query) || (currentQuestion.test(query) && quoteQuestion.test(query)) ||
    /\b(btc|bitcoin|eth|ethereum|gold|silver|sensex|nifty)\b.*\b(price|rate|quote)\b/i.test(query);
}

const rupees = new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' });
const time = new Intl.DateTimeFormat('en-IN', {dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Kolkata'});

async function delhiFuel(query: string) {
  const fuel = /\bdiesel\b/i.test(query) ? 'diesel' : 'petrol';
  const url = `https://www.hindustantimes.com/fuel-prices/${fuel}-state-delhi`;
  const response = await fetch(url, {signal: AbortSignal.timeout(6500)});
  if (!response.ok) return undefined;
  const html = await response.text();
  const today = new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Kolkata'}).format(new Date());
  const match = html.match(/"state":"delhi","displayName":"Delhi","price":"(\d+\.\d{2})","date":"(\d{4}-\d{2}-\d{2})"/i);
  if (!match || match[2] !== today) return undefined;
  return `Delhi ${fuel} is **${rupees.format(Number(match[1]))} per litre** on ${match[2]} (IST). Pump prices can vary. [Hindustan Times daily price tracker](${url})`;
}

export async function verifiedCurrentPrice(query: string): Promise<string> {
  try {
    if (/\bdelhi\b/i.test(query) && /\b(petrol|gasoline|diesel)\b/i.test(query) && !/\bcng\b/i.test(query)) {
      const fuel = await delhiFuel(query);
      if (fuel) return fuel;
    } else if (/\b(btc|bitcoin|eth|ethereum)\b/i.test(query)) {
      const symbol = /\b(btc|bitcoin)\b/i.test(query) ? 'btc' : 'eth';
      const quote = (await getCryptoPrices(10)).find(row => row.symbol === symbol);
      if (quote) {
        const stamp = typeof quote.last_updated === 'string' ? Date.parse(quote.last_updated) : NaN;
        const fetched = typeof quote.fetched_at === 'string' ? Date.parse(quote.fetched_at) : NaN;
        if (stamp > Date.now() - 180000 || fetched > Date.now() - 60000) {
          const coinbase = quote._source === 'Coinbase';
          const source = coinbase ? 'Coinbase' : quote._source === 'Kraken' ? 'Kraken' : 'CoinGecko';
          const link = coinbase ? `https://www.coinbase.com/price/${quote.id}` : source === 'Kraken'
            ? 'https://www.kraken.com/prices' : `https://www.coingecko.com/en/coins/${quote.id}`;
          const timing = Number.isFinite(stamp) ? `Trade time ${time.format(stamp)} IST.`
            : `Retrieved ${time.format(fetched)} IST. The feed omits trade time.`;
          return `**${quote.name} · ${rupees.format(quote.current_price)}**. ${timing} [${source}](${link})`;
        }
      }
    } else if (/\b(futures|comex)\b/i.test(query) && /\b(gold|silver)\b/i.test(query)) {
      const symbol = /\bsilver\b/i.test(query) ? 'SI=F' : 'GC=F';
      const quote = await getAsset(symbol, 'commodities');
      if (quote) {
        return `The latest available ${quote.name} futures quote is **${rupees.format(quote.price)} per ${quote.unit}**. Quote time ${time.format(Date.parse(quote.quoted_at))} IST. [Yahoo Finance](https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/)`;
      }
    }
  } catch { /* The feed could not verify a quote. */ }
  return 'I couldn’t verify a current price for that request. Check the latest dated quote from the relevant exchange or price tracker.';
}
