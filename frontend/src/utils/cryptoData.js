// src/utils/cryptoData.js
// Reliable real-time crypto data fetched DIRECTLY from the browser.
// Bypasses the backend Worker (which gets rate-limited by CoinGecko on shared
// Cloudflare egress IPs and falls back to ₹0 mock coins).
//
// Sources (all CORS-enabled, browser-safe):
//   1. CoinGecko `/coins/markets` (vs_currency=inr) — rich metadata + sparkline
//   2. Worker with Kraken fallback.

const COINGECKO_MARKETS = 'https://api.coingecko.com/api/v3/coins/markets';
const COINGECKO_SEARCH = 'https://api.coingecko.com/api/v3/search';
const BASE = (process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');

export async function getUsdInr() {
  try {
    const res = await fetch(BASE + '/api/markets/fx', {signal: AbortSignal.timeout(5000)});
    if (res.ok) return (await res.json()).rate;
  } catch { /* Foreign currency conversion is unavailable. */ }
  return null;
}

// Returns an array of top cryptocurrencies (price in INR), or throws if all sources fail.
export async function fetchTopCrypto(limit = 20, sparkline = true) {
  try {
    const res = await fetch(`${COINGECKO_MARKETS}?vs_currency=inr&order=market_cap_desc&per_page=${Math.min(limit, 100)}&page=1&sparkline=${sparkline}&price_change_percentage=24h,7d`, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const data = await res.json();
      // Reject zero/mock payloads (CoinGecko returning empty on rate-limit)
      if (Array.isArray(data) && data.length && (data[0].current_price || 0) > 0) {
        return data.filter(coin => coin.current_price > 0).map(coin => ({ ...coin, _source: 'CoinGecko' }));
      }
    }
  } catch { /* try fallback */ }
  try {
    const base = (process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');
    const response = await fetch(`${base}/api/markets/crypto?limit=${limit}`, { signal: AbortSignal.timeout(6000) });
    if (response.ok) {
      const quotes = (await response.json()).filter(coin => coin.current_price > 0);
      if (quotes.length) return quotes;
    }
  } catch { /* Both providers are unavailable. */ }
  throw new Error('Crypto quotes unavailable');
}

// Browser-direct crypto search (CoinGecko). Returns { coins: [...] } shaped like the API.
export async function searchCrypto(query) {
  if (!query?.trim()) return { coins: [] };
  try {
    const sres = await fetch(`${COINGECKO_SEARCH}?query=${encodeURIComponent(query)}`);
    if (!sres.ok) return { coins: [] };
    const coins = (await sres.json()).coins?.slice(0, 8) || [];
    if (!coins.length) return { coins: [] };
    const ids = coins.map(c => c.id).join(',');
    const pres = await fetch(`${COINGECKO_MARKETS}?vs_currency=inr&ids=${ids}&order=market_cap_desc&sparkline=true&price_change_percentage=24h,7d`, { signal: AbortSignal.timeout(6000) });
    if (!pres.ok) return { coins };
    const data = await pres.json();
    return { coins: data.map(c => ({ ...c, _source: 'CoinGecko' })) };
  } catch {
    return { coins: [] };
  }
}

// True if a coin payload looks like the ₹0 mock fallback (unusable).
export function isMockCoin(coin) {
  return coin && (coin.current_price == null || coin.current_price === 0) && !coin._source;
}
