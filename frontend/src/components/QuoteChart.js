import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rupees } from '../utils/quotes';

const day = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', day:'numeric', month:'short'});
const clock = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', hour:'numeric', minute:'2-digit'});
const compact = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 2});

function axisPrice(price) {
  if (price >= 10000000) return '₹' + compact.format(price / 10000000) + 'Cr';
  if (price >= 100000) return '₹' + compact.format(price / 100000) + 'L';
  return rupees(price);
}

export default function QuoteChart({ prices, label, unit, source }) {
  const data = (prices || []).filter(point => Number.isFinite(point?.time) && Number.isFinite(point?.price) && point.price > 0);
  if (data.length < 2) return <p className="p-5 text-sm text-muted-foreground">Price history unavailable.</p>;

  const start = data[0];
  const end = data[data.length - 1];
  const intraday = day.format(start.time) === day.format(end.time);
  const change = 100 * (end.price - start.price) / start.price;
  const ticks = [start.time, data[Math.floor(data.length / 2)].time, end.time]
    .filter((time, index, values) => values.indexOf(time) === index);
  const formatted = price => rupees(price) + (unit ? ' / ' + unit : '');
  return <section className="p-4" aria-label={label}>
    <div className="mb-3">
      <h3 className="text-sm font-semibold">{label} <span className="ml-2 text-muted-foreground">₹{unit ? ' per ' + unit : ''}</span></h3>
      <p className="text-xs text-muted-foreground">{day.format(start.time)}{!intraday && ' – ' + day.format(end.time)} · IST{source && ' · ' + source}</p>
    </div>
    <dl className="mb-4 grid grid-cols-3 gap-2 text-xs sm:text-sm">
      <div><dt className="text-muted-foreground">Start</dt><dd className="font-semibold">{rupees(start.price)}</dd></div>
      <div><dt className="text-muted-foreground">End</dt><dd className="font-semibold">{rupees(end.price)}</dd></div>
      <div><dt className="text-muted-foreground">Period change</dt><dd className="font-semibold">{change > 0 ? '+' : ''}{change.toFixed(2)}%</dd></div>
    </dl>
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{top:8, right:12, bottom:5, left:0}}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4"/>
        <XAxis dataKey="time" type="number" domain={[start.time,end.time]} ticks={ticks} interval={0} tickMargin={8}
          tickFormatter={value => (intraday ? clock : day).format(value)}
          tick={{fontSize:11,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false}/>
        <YAxis domain={['auto','auto']} tickFormatter={axisPrice} width={75}
          tick={{fontSize:11,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false}/>
        <Tooltip formatter={value => [formatted(value), 'Price']}
          labelFormatter={time => `${day.format(time)}, ${clock.format(time)} IST`}
          contentStyle={{background:'hsl(var(--card))',border:'1px solid hsl(var(--border))',borderRadius:12,color:'hsl(var(--foreground))'}}
          itemStyle={{color:'hsl(var(--foreground))'}} />
        <Line dataKey="price" stroke="#9384ff" strokeWidth={2} dot={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
    <p className="text-xs text-muted-foreground">Read left to right. Hover or tap for the date and price.</p>
  </section>;
}
