import { cacheGet, cacheSet } from './cache';

const directoryUrl = 'https://www.hindustantimes.com/fuel-prices/';
const source = 'Hindustan Times';
const timezone = 'Asia/Kolkata';
const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone:timezone, year:'numeric', month:'2-digit', day:'2-digit'});
const dayLabel = new Intl.DateTimeFormat('en-IN', {timeZone:timezone, dateStyle:'long'});
const rupees = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'});
const fuelWords = /\b(petrol|gasoline|diesel|cng|lpg|fuel)\b|पेट्रोल|डी[जज़]ल/iu;

type Fuel = 'petrol' | 'diesel';
type City = { slug: string; names: string[] };
type PriceRow = { city?: string; price?: string; date?: string; displayName?: string; state?: string };
type Page = {
  fuelType?: string;
  from?: string;
  area?: string;
  currentDayData?: PriceRow[];
  areaRes?: PriceRow[];
  fallbackData?: {cities?: {cityName?: string; displayName?: string}[]};
};

const cityAliases: Record<string,string[]> = {
  allahabad: ['Prayagraj', 'प्रयागराज'],
  bangalore: ['Bengaluru', 'बेंगलुरु'],
  bareilly: ['Bareli', 'बरेली'],
  gurgaon: ['Gurugram', 'गुरुग्राम'],
  mumbai: ['Bombay', 'मुंबई'],
  chennai: ['Madras', 'चेन्नई'],
  kolkata: ['Calcutta', 'कोलकाता'],
  lucknow: ['लखनऊ'],
  'new-delhi': ['Delhi', 'Dilli', 'नई दिल्ली', 'दिल्ली'],
  shimoga: ['Shivamogga'],
  'sri-ganganagar': ['Sriganganagar', 'Shri Ganganagar'],
  'sri-potti-sriramulu-nellore': ['Nellore'],
};

function normalize(value: string) {
  return value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
}

async function getPage(url: string): Promise<Page | undefined> {
  for (const timeout of [4500, 6500]) {
    try {
      const response = await fetch(url, {signal:AbortSignal.timeout(timeout)});
      if (!response.ok && response.status < 500) return undefined;
      if (!response.ok) continue;
      const script = (await response.text()).match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      return script ? JSON.parse(script[1]).props?.pageProps : undefined;
    } catch { /* A transient feed error may clear on the second attempt. */ }
  }
  return undefined;
}

async function getCities(): Promise<City[]> {
  const cached = cacheGet<City[]>('fuel-cities');
  if (cached) return cached;
  const rows = (await getPage(directoryUrl))?.fallbackData?.cities;
  const cities = (rows || []).flatMap(row => {
    const slug = row.cityName;
    if (!slug || !/^[a-z\d]+(?:-[a-z\d]+)*$/.test(slug)) return [];
    const names = [...new Set([row.displayName || slug, slug, ...(cityAliases[slug] || [])].map(normalize))];
    return [{slug, names}];
  });
  if (cities.length) cacheSet('fuel-cities', cities, 86400);
  return cities;
}

const aliases = new Map(Object.entries(cityAliases).flatMap(([slug, names]) =>
  names.map(name => [normalize(name), slug] as const)));

function explicitCities(query: string): City[] {
  // A full place after a location preposition takes priority over a substring
  // in the directory. The quote page still has to confirm the exact city slug.
  const location = query.match(/\b(?:in|at|for)\s+(.+?)(?=[,.?!]|\s+(?:today|tomorrow|yesterday|right now|now|please|as of|in (?:rupees|inr)|for today)\b|$)/i)?.[1];
  if (!location) return [];
  const places = location.split(/\s+(?:and|vs\.?|versus)\s+|\s*&\s*/i);
  const resolved = places.flatMap(part => {
    const name = normalize(part.replace(/^(?:the )?city of /i, '').replace(/^(?:petrol|diesel) (?:in|at|for) /i, ''));
    const alias = aliases.get(name);
    if (alias) return [{slug:alias, names:[name]}];
    if (!/^[a-z][a-z\d]*(?: [a-z\d]+){0,4}$/.test(name)) return [];
    return [{slug:name.replace(/ /g,'-'), names:[name]}];
  });
  return [...new Map(resolved.map(city => [city.slug,city])).values()].slice(0,3);
}

function findCities(query: string, cities: City[]): City[] {
  const input = ' ' + normalize(query) + ' ';
  const names = cities.flatMap(city => city.names.map(name => ({ city, name })))
    .sort((a, b) => b.name.length - a.name.length);
  const matched = new Map<string,City>();
  const spans: {start: number; end: number}[] = [];
  for (const {city,name} of names) {
    if (!name) continue;
    const start = input.indexOf(' ' + name + ' ');
    const end = start + name.length + 1;
    if (start < 0 || spans.some(span => start < span.end && end > span.start)) continue;
    spans.push({start,end});
    matched.set(city.slug,city);
  }
  return [...matched.values()].slice(0,3);
}

function requestedFuels(query: string): Fuel[] {
  const fuels: Fuel[] = [];
  if (/\b(petrol|gasoline)\b|पेट्रोल/iu.test(query)) fuels.push('petrol');
  if (/\bdiesel\b|डी[जज़]ल/iu.test(query)) fuels.push('diesel');
  if (fuels.length || /\b(cng|lpg)\b/i.test(query)) return fuels;
  return ['petrol','diesel'];
}

async function getQuote(fuel: Fuel, city: City, today: string) {
  const url = `${directoryUrl}${fuel}-city-${city.slug}`;
  const page = await getPage(url);
  if (page?.fuelType !== fuel || page.area !== city.slug || page.from !== 'city') return null;
  const lastWeek = Date.parse(today) - 7 * 86400000;
  const rows = [...(page.currentDayData || []), ...(page.areaRes || [])];
  const row = rows.filter(r => r.city === city.slug && r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    r.date <= today && Date.parse(r.date) >= lastWeek && Number(r.price) > 0)
    .sort((a,b) => b.date!.localeCompare(a.date!))[0];
  return row ? {city:row.displayName || city.slug, price:Number(row.price), date:row.date!, url} : null;
}

export function isFuelQuestion(query: string) {
  return fuelWords.test(query);
}

export async function currentFuelPrice(query: string, now = new Date()): Promise<string> {
  const today = calendar.format(now);
  const checked = `Checked ${dayLabel.format(now)} (IST). [${source} fuel-price directory](${directoryUrl})`;
  const fuels = requestedFuels(query);
  if (!fuels.length) return `I can verify petrol and diesel prices from this directory. A dated CNG or LPG quote is unavailable here. ${checked}`;

  let matches = explicitCities(query);
  if (!matches.length) {
    try { matches = findCities(query, await getCities()); }
    catch { return `I couldn’t reach the city fuel-price directory. ${checked}`; }
  }
  if (!matches.length) return `I couldn’t match a city in the fuel-price directory. Enter the city name, for example “diesel in Bareilly”. ${checked}`;

  const answers = await Promise.all(matches.flatMap(city => fuels.map(async fuel => {
    const quote = await getQuote(fuel,city,today).catch(() => null);
    if (!quote) return `- No recent ${fuel} quote verified for ${city.slug.replace(/-/g,' ')}. ${checked}`;
    const date = dayLabel.format(new Date(quote.date + 'T00:00:00Z'));
    const freshness = quote.date === today ? '' : ' · Latest published quote';
    return `- **${quote.city} ${fuel} · ${rupees.format(quote.price)} per litre** · ${date} (IST)${freshness}. [${source}](${quote.url})`;
  })));
  return answers.join('\n') + '\n\nRetail rates may vary by pump.';
}
