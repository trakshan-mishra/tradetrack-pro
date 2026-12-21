const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
export function rupees(value) {
  if (!Number.isFinite(value)) return 'Unavailable';
  if (value !== 0 && Math.abs(value) < 1) return '₹' + value.toLocaleString('en-IN', {maximumSignificantDigits: 4});
  return inr.format(value).replace(/\.00$/, '');
}

export function quoteTime(timestamp, closed, delay = 5) {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return 'Quote time unavailable';
  const date = new Date(time);
  const state = closed ? 'Market closed' : Date.now() - time > delay * 60000 ? 'Delayed' : 'As of';
  return state + ' · ' + date.toLocaleString('en-IN', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
}
