import { cacheSet, cacheGet } from './cache';
import { exchangeRate } from './fx';

const round2 = (n: number): number => Math.round(n * 100) / 100;

const DEFAULT_STOCKS: Record<string, string> = {
  // US megacaps
  AAPL: 'Apple Inc.', GOOGL: 'Alphabet Inc.', MSFT: 'Microsoft Corp.',
  AMZN: 'Amazon.com Inc.', TSLA: 'Tesla Inc.', NVDA: 'NVIDIA Corp.',
  META: 'Meta Platforms', NFLX: 'Netflix Inc.',
  AMD: 'AMD', INTC: 'Intel Corp.', ORCL: 'Oracle Corp.',
  ADBE: 'Adobe Inc.', PYPL: 'PayPal', CRM: 'Salesforce',
  UBER: 'Uber', SHOP: 'Shopify', SQ: 'Block Inc.',
  JPM: 'JPMorgan Chase', BAC: 'Bank of America', V: 'Visa', MA: 'Mastercard',
  WMT: 'Walmart', DIS: 'Disney', KO: 'Coca-Cola', PEP: 'PepsiCo',
  XOM: 'ExxonMobil', CVX: 'Chevron', PFE: 'Pfizer', JNJ: 'Johnson & Johnson',
  UNH: 'UnitedHealth', BA: 'Boeing', GS: 'Goldman Sachs',
  // NSE majors
  'RELIANCE.NS': 'Reliance Industries', 'TCS.NS': 'Tata Consultancy Services',
  'INFY.NS': 'Infosys', 'HDFCBANK.NS': 'HDFC Bank',
  'ICICIBANK.NS': 'ICICI Bank', 'SBIN.NS': 'State Bank of India',
  'BHARTIARTL.NS': 'Bharti Airtel', 'ITC.NS': 'ITC Limited',
  'KOTAKBANK.NS': 'Kotak Mahindra Bank', 'LT.NS': 'Larsen & Toubro',
  'HINDUNILVR.NS': 'Hindustan Unilever', 'BAJFINANCE.NS': 'Bajaj Finance',
  'ASIANPAINT.NS': 'Asian Paints', 'MARUTI.NS': 'Maruti Suzuki',
  'TITAN.NS': 'Titan Company', 'WIPRO.NS': 'Wipro',
  'ONGC.NS': 'Oil & Natural Gas Corp', 'NTPC.NS': 'NTPC Limited',
  'TATAMOTORS.NS': 'Tata Motors', 'SUNPHARMA.NS': 'Sun Pharmaceutical',
  // NSE expanded
  'AXISBANK.NS': 'Axis Bank', 'HCLTECH.NS': 'HCL Technologies',
  'ULTRACEMCO.NS': 'UltraTech Cement', 'NESTLEIND.NS': 'Nestle India',
  'POWERGRID.NS': 'Power Grid Corp', 'TATASTEEL.NS': 'Tata Steel',
  'COALINDIA.NS': 'Coal India', 'DRREDDY.NS': 'Dr Reddys Labs',
  'CIPLA.NS': 'Cipla', 'GRASIM.NS': 'Grasim Industries',
  'ADANIPORTS.NS': 'Adani Ports', 'EICHERMOT.NS': 'Eicher Motors',
  'BPCL.NS': 'BPCL', 'BRITANNIA.NS': 'Britannia', 'HEROMOTOCO.NS': 'Hero MotoCorp',
  'DIVISLAB.NS': 'Divis Labs', 'TATACONSUM.NS': 'Tata Consumer',
  'BAJAJ-AUTO.NS': 'Bajaj Auto', 'UPL.NS': 'UPL',
  'SHRIRAMFIN.NS': 'Shriram Finance', 'SBILIFE.NS': 'SBI Life',
  'HDFCLIFE.NS': 'HDFC Life', 'TECHM.NS': 'Tech Mahindra',
  'ADANIENT.NS': 'Adani Enterprises', 'ZOMATO.NS': 'Zomato',
  'DMART.NS': 'Avenue Supermarts', 'PNB.NS': 'Punjab National Bank',
  'CANBK.NS': 'Canara Bank', 'INDUSINDBK.NS': 'IndusInd Bank',
  'M&M.NS': 'Mahindra & Mahindra', 'BAJAJFINSV.NS': 'Bajaj Finserv',
  'PIDILITIND.NS': 'Pidilite Industries', 'DABUR.NS': 'Dabur India',
  'GODREJCP.NS': 'Godrej Consumer', 'MARICO.NS': 'Marico',
  'HAVELLS.NS': 'Havells India', 'DLF.NS': 'DLF',
  'IOC.NS': 'Indian Oil Corp', 'GAIL.NS': 'GAIL India',
  'MOTHERSON.NS': 'Motherson Sumi', 'BOSCHLTD.NS': 'Bosch',
};

const DEFAULT_COMMODITIES: Record<string, string> = {
  'GC=F': 'Gold', 'SI=F': 'Silver', 'CL=F': 'Crude Oil (WTI)',
  'BZ=F': 'Crude Oil (Brent)', 'NG=F': 'Natural Gas', 'HG=F': 'Copper',
  'PL=F': 'Platinum', 'PA=F': 'Palladium',
  'ZW=F': 'Wheat', 'ZC=F': 'Corn', 'ZS=F': 'Soybeans', 'KC=F': 'Coffee',
  'SB=F': 'Sugar', 'CC=F': 'Cocoa', 'CT=F': 'Cotton',
  'LE=F': 'Live Cattle', 'GF=F': 'Feeder Cattle',

};

interface Coin {
  id: string; symbol: string; name: string; image?: string;
  current_price: number; price_usd?: number; market_cap?: number;
  total_volume?: number; market_cap_rank?: number;
  price_change_percentage_24h?: number; high_24h?: number; low_24h?: number;
  sparkline_in_7d?: { price: number[] };
  [key: string]: unknown;
}

// Real-time Kraken fallback — works from Cloudflare Worker IPs (Binance blocks them 403).
const KRAKEN_PAIRS: Record<string, [string, string, string, string]> = {
  BTC:   ['XXBTZUSD', 'bitcoin', 'Bitcoin', 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png'],
  ETH:   ['XETHZUSD', 'ethereum', 'Ethereum', 'https://assets.coingecko.com/coins/images/279/large/ethereum.png'],
  SOL:   ['SOLUSD', 'solana', 'Solana', 'https://assets.coingecko.com/coins/images/4128/large/solana.png'],
  XRP:   ['XXRPZUSD', 'ripple', 'XRP', 'https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png'],
  ADA:   ['ADAUSD', 'cardano', 'Cardano', 'https://assets.coingecko.com/coins/images/975/large/cardano.png'],
  DOT:   ['DOTUSD', 'polkadot', 'Polkadot', 'https://assets.coingecko.com/coins/images/12171/large/polkadot.png'],
  LTC:   ['XLTCZUSD', 'litecoin', 'Litecoin', 'https://assets.coingecko.com/coins/images/2/large/litecoin.png'],
  AVAX:  ['AVAXUSD', 'avalanche-2', 'Avalanche', 'https://assets.coingecko.com/coins/images/12559/large/Avalanche_Circle_Red.png'],
  LINK:  ['LINKUSD', 'chainlink', 'Chainlink', 'https://assets.coingecko.com/coins/images/877/large/chainlink-new-logo.png'],
  POL: ['POLUSD', 'polygon-ecosystem-token', 'Polygon', 'https://assets.coingecko.com/coins/images/4713/large/polygon.png'],
};

async function getKrakenFallbackCrypto(limit: number): Promise<Coin[]> {
  try {
    const fx = await exchangeRate();
    const usdInr = fx.rate;
    const entries = Object.entries(KRAKEN_PAIRS).slice(0, Math.min(limit, Object.keys(KRAKEN_PAIRS).length));
    const pairNames = entries.map(([, v]) => v[0]).join(',');
    const r = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${pairNames}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!r.ok) throw new Error(`Kraken ${r.status}`);
    const data = await r.json() as { result?: Record<string, { c: string[]; p: string[]; l: string[]; h: string[]; v: string[] }> };
    if (!data.result) return [];
    return entries.map(([base, meta]): Coin => {
      const [pair, cid, name, image] = meta;
      const row = data.result![pair] || data.result![`${pair}USDT`];
      const priceUsd = row ? parseFloat(row.c[0]) : 0;

      return {
        id: cid, symbol: base.toLowerCase(), name, image,
        current_price: round2(priceUsd * usdInr),
        price_usd: priceUsd, fx_at: new Date(fx.asOf).toISOString(), fetched_at: new Date().toISOString(), _source: "Kraken",

        total_volume: Math.round((row ? parseFloat(row.v[1]) : 0) * priceUsd * usdInr),
        market_cap_rank: undefined,

        high_24h: round2((row ? parseFloat(row.h[1]) : priceUsd) * usdInr),
        low_24h: round2((row ? parseFloat(row.l[1]) : priceUsd) * usdInr),
        sparkline_in_7d: { price: [] },
      };
    }).filter(coin => coin.current_price > 0);
  } catch (e) {
    console.error('Kraken fallback failed', e);
    return [];
  }
}

const additionalCoinbaseMarkets = [
  ['DOGE', 'dogecoin', 'Dogecoin'], ['TRX', 'tron', 'TRON'],
  ['BCH', 'bitcoin-cash', 'Bitcoin Cash'], ['XLM', 'stellar', 'Stellar'],
  ['HBAR', 'hedera-hashgraph', 'Hedera'], ['SUI', 'sui', 'Sui'],
  ['SHIB', 'shiba-inu', 'Shiba Inu'], ['UNI', 'uniswap', 'Uniswap'],
  ['TON', 'the-open-network', 'Toncoin'], ['NEAR', 'near', 'NEAR Protocol'],
  ['ATOM', 'cosmos', 'Cosmos'], ['APT', 'aptos', 'Aptos'],
  ['ARB', 'arbitrum', 'Arbitrum'], ['OP', 'optimism', 'Optimism'],
  ['AAVE', 'aave', 'Aave'], ['ICP', 'internet-computer', 'Internet Computer'],
  ['FIL', 'filecoin', 'Filecoin'], ['PEPE', 'pepe', 'Pepe'],
  ['ETC', 'ethereum-classic', 'Ethereum Classic'], ['ALGO', 'algorand', 'Algorand'],
  ['GRT', 'the-graph', 'The Graph'], ['INJ', 'injective-protocol', 'Injective'],
  ['MKR', 'maker', 'Maker'], ['SAND', 'the-sandbox', 'The Sandbox'],
  ['MANA', 'decentraland', 'Decentraland'], ['CHZ', 'chiliz', 'Chiliz'],
];
const coinbaseMarkets = [
  ...Object.entries(KRAKEN_PAIRS).map(([symbol, [,id,name,image]]) => [symbol,id,name,image]),
  ...additionalCoinbaseMarkets,
];

async function getCoinbaseCrypto(limit: number): Promise<Coin[]> {
  try {
    const [response, fx] = await Promise.all([
      fetch('https://api.exchange.coinbase.com/products/stats', {
        headers: { 'User-Agent': 'TradeTrackWorker/1.0' }, signal: AbortSignal.timeout(5000),
      }),
      exchangeRate(),
    ]);
    if (!response.ok) return [];
    const data = await response.json() as Record<string,{stats_24hour:Record<string,string>}>;
    const fetchedAt = new Date().toISOString();
    const rows: Coin[] = [];
    for (const [symbol,id,name,image] of coinbaseMarkets) {
      const stats = data[symbol + '-USD']?.stats_24hour;
      const price = Number(stats?.last);
      const open = Number(stats?.open);
      if (!(price > 0)) continue;
      rows.push({
        id, name, image, symbol:symbol.toLowerCase(), current_price:price * fx.rate,
        price_change_percentage_24h:open > 0 ? (price / open - 1) * 100 : undefined,
        high_24h:Number(stats.high) * fx.rate, low_24h:Number(stats.low) * fx.rate,
        fetched_at:fetchedAt, fx_at:new Date(fx.asOf).toISOString(), _source:'Coinbase',
      });
    }
    return rows.slice(0, limit);
  } catch { return []; }
}

export async function getCryptoPrices(limit = 20): Promise<Coin[]> {
  const cacheKey = `crypto_inr_${limit}`;
  const cached = cacheGet<Coin[]>(cacheKey);
  if (cached) return cached;
  try {
    const params = new URLSearchParams({
      vs_currency: 'inr', order: 'market_cap_desc',
      per_page: String(Math.min(limit, 100)), page: '1',
      sparkline: 'false', price_change_percentage: '24h,7d',
    });
    const resp = await fetch(`https://api.coingecko.com/api/v3/coins/markets?${params}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'TradeTrackWorker/1.0' },
      signal: AbortSignal.timeout(3000),
    });
    if (resp.ok) {
      const data = (await resp.json() as Coin[]).filter(c => c.current_price > 0);
      if (data.length && (data[0].current_price || 0) > 0) {
        cacheSet(cacheKey, data, 15);
        return data;
      }
    }
  } catch (e) {
    console.error('Crypto API error', e);
  }
  const coinbase = await getCoinbaseCrypto(limit);
  if (coinbase.length) {
    cacheSet(cacheKey, coinbase, 10);
    return coinbase;
  }
  const kraken = await getKrakenFallbackCrypto(limit);
  if (kraken.length) cacheSet(cacheKey, kraken, 10);
  return kraken;
}

export async function searchCrypto(query: string): Promise<{ coins: Coin[] }> {
  try {
    const searchResp = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!searchResp.ok) return { coins: [] };
    const coins = ((await searchResp.json() as { coins?: Coin[] }).coins ?? []).slice(0, 5);
    if (!coins.length) return { coins: [] };
    const ids = coins.map((c) => c.id).join(',');
    const priceResp = await fetch(
      `https://api.coingecko.com/api/v3/coins/markets?${new URLSearchParams({
        vs_currency: 'inr', ids, order: 'market_cap_desc',
        sparkline: 'true', price_change_percentage: '24h,7d',
      })}`,
      { headers: { Accept: 'application/json' } },
    );
    if (priceResp.ok) return { coins: await priceResp.json() as Coin[] };
    return { coins };
  } catch (e) {
    console.error('Crypto search error', e);
    return { coins: [] };
  }
}

interface StockRow {
  symbol: string; name: string; price: number; price_usd: number | null;
  change: number; change_percent: number; high: number; low: number;
  volume: number; currency: string; exchange: string; quoted_at: string;
  fx_at?: string; closed: boolean; unit?: string; history?: number[];
}

const units: Record<string,string> = {
  'GC=F':'troy oz','SI=F':'troy oz','PL=F':'troy oz','PA=F':'troy oz',
  'CL=F':'barrel','BZ=F':'barrel','NG=F':'MMBtu','HG=F':'lb',
  'ZW=F':'bushel','ZC=F':'bushel','ZS=F':'bushel','CC=F':'tonne',
  'KC=F':'lb','SB=F':'lb','CT=F':'lb','LE=F':'lb','GF=F':'lb',
};

type Spark = {
  meta: {
    currency:string; regularMarketPrice:number; regularMarketTime:number;
    previousClose:number; chartPreviousClose:number; exchangeName:string;
    regularMarketDayHigh:number; regularMarketDayLow:number; regularMarketVolume:number;
    currentTradingPeriod?:{regular:{start:number;end:number}};
  };
  indicators?:{quote?:{close?:number[]}[]};
};

async function batch(symbols:string[]) {
  const query = new URLSearchParams({symbols:symbols.join(','),range:'1d',interval:'5m'});
  const response = await fetch('https://query1.finance.yahoo.com/v7/finance/spark?' + query, {
    headers:{'User-Agent':'Mozilla/5.0'}, signal:AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('Yahoo Finance unavailable');
  const data = await response.json() as {spark:{result:{symbol:string; response:Spark[]}[]}};
  return data.spark.result.map(row => [row.symbol, row.response[0]] as const);
}

async function fetchMarketData(symbols: string[], names: Record<string, string> = {}, history = false): Promise<StockRow[]> {
  // Limit upstream requests and isolate a failed batch from the other exchanges.
  const groups = [];
  for (let i=0; i<symbols.length; i+=15) groups.push(batch(symbols.slice(i,i+15)).catch(() => []));
  const [quotes, fx] = await Promise.all([Promise.all(groups), exchangeRate().catch(() => null)]);
  const rows = new Map(quotes.flat());
  const results:StockRow[] = [];
  for (const sym of symbols) {
    const row = rows.get(sym);
    const m = row?.meta;
    if (!m || !(m.regularMarketPrice > 0 && m.regularMarketTime > 0)) continue;
    const native = m.currency === 'INR';
    if (!native && (!fx || !['USX','USD'].includes(m.currency))) continue;
    // Yahoo reports agricultural futures in US cents per underlying unit.
    const mult = native ? 1 : fx!.rate / (m.currency === 'USX' ? 100 : 1);
    const prev = m.previousClose || m.chartPreviousClose;
    if (!(prev > 0)) continue;
    const price = m.regularMarketPrice;
    const session = m.currentTradingPeriod?.regular;
    const now = Date.now()/1000;
    const clean = sym.replace(/\.(NS|BO)$/, '');
    results.push({
      symbol: clean, name:names[sym] || clean, exchange:m.exchangeName, currency:'INR',
      unit:units[sym], quoted_at:new Date(m.regularMarketTime*1000).toISOString(),
      closed:!!session && (now < session.start || now >= session.end),
      fx_at:native ? undefined : new Date(fx!.asOf).toISOString(),
      price:round2(price*mult), price_usd:native ? null : price * mult / fx!.rate,
      change:round2((price-prev)*mult), change_percent:round2((price-prev)*100/prev),
      high:round2((m.regularMarketDayHigh ?? price)*mult), low:round2((m.regularMarketDayLow ?? price)*mult),
      volume:m.regularMarketVolume || 0,
      history:history ? row?.indicators?.quote?.[0]?.close?.filter(v => v > 0).map(v => round2(v*mult)) : undefined,
    });
  }
  return results;
}

export async function getAsset(symbol:string, kind:string) {
  if (kind !== 'stocks' && kind !== 'commodities') return undefined;
  const names = kind === 'stocks' ? DEFAULT_STOCKS : DEFAULT_COMMODITIES;
  const key = Object.keys(names).find(s => s.replace(/\.(NS|BO)$/, '') === symbol.toUpperCase());
  return key ? (await fetchMarketData([key], names, true))[0] : undefined;
}

export async function getStocks(): Promise<StockRow[]> {
  const cached = cacheGet<StockRow[]>('stocks_default');
  if (cached) return cached;
  const results = await fetchMarketData(Object.keys(DEFAULT_STOCKS), DEFAULT_STOCKS);
  if (results.length) cacheSet('stocks_default', results, 15);
  return results;
}

export async function getCommodities(): Promise<StockRow[]> {
  const cached = cacheGet<StockRow[]>('commodities_default');
  if (cached) return cached;
  const results = await fetchMarketData(Object.keys(DEFAULT_COMMODITIES), DEFAULT_COMMODITIES);
  if (results.length) cacheSet('commodities_default', results, 15);
  return results;
}

export async function searchYfinanceGlobal(query: string): Promise<StockRow[]> {
  try {
    const r = await fetch(
      `https://query2.finance.yahoo.com/v1/finance/search?${new URLSearchParams({
        q: query, quotesCount: '8', newsCount: '0',
      })}`,
      { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } },
    );
    if (!r.ok) return [];
    const data = await r.json() as { quotes?: Array<{ symbol: string; shortname?: string; longname?: string }> };
    const quotes = (data?.quotes ?? []).filter((q) => q.symbol);
    if (!quotes.length) return [];
    const symbols = quotes.slice(0, 8).map((q) => q.symbol);
    const names: Record<string, string> = {};
    for (const q of quotes) names[q.symbol] = q.shortname || q.longname || q.symbol;
    return await fetchMarketData(symbols, names);
  } catch (e) {
    console.warn('Yahoo search failed', e);
    return [];
  }
}

export async function getCryptoHistory(id: string) {
  const market = coinbaseMarkets.find(([symbol, coinId]) =>
    coinId === id || symbol.toLowerCase() === id);
  if (!market) return null;
  const [symbol] = market;
  const base = `https://api.exchange.coinbase.com/products/${symbol}-USD`;
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 86400000);
  const query = new URLSearchParams({start: start.toISOString(), end: end.toISOString(), granularity:'3600'});
  const options = { headers: { 'User-Agent': 'TradeTrackWorker/1.0' }, signal: AbortSignal.timeout(4500) };
  const [candles, stats, fx] = await Promise.all([
    fetch(base + '/candles?' + query, options).then(r => r.ok ? r.json() as Promise<number[][]> : null).catch(() => null),
    fetch(base + '/stats', options).then(r => r.ok ? r.json() as Promise<Record<string, string>> : null).catch(() => null),
    exchangeRate().catch(() => null),
  ]);
  if (!fx || !Array.isArray(candles)) return null;
  const prices = candles.filter(candle => candle[4] > 0).sort((a,b) => a[0] - b[0]).map(candle => candle[4] * fx.rate);
  const open = Number(stats?.open);
  const last = Number(stats?.last);
  return {
    prices, source: 'Coinbase',
    high: stats && Number(stats.high) > 0 ? Number(stats.high) * fx.rate : undefined,
    low: stats && Number(stats.low) > 0 ? Number(stats.low) * fx.rate : undefined,
    change: open > 0 && last > 0 ? 100 * (last / open - 1) : undefined,
  };
}
