import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rupees } from '../utils/quotes';

const formatTime = time => new Date(time).toLocaleString('en-IN', {
  day:'numeric', month:'short', hour:'numeric', minute:'2-digit',
});

export default function QuoteChart({ prices, label, unit }) {
  const data = (prices || []).map(point => typeof point === 'number' ? {price:point} : point);
  if (data.length < 2) return <p className="p-5 text-sm text-muted-foreground">Price history unavailable.</p>;
  const timed = Number.isFinite(data[0].time);
  const formatted = price => rupees(price) + (unit ? ' / ' + unit : '');
  return <section className="p-4" aria-label={label}>
    <h3 className="mb-3 text-sm font-semibold">{label}{unit && <span className="ml-2 text-muted-foreground">₹ per {unit}</span>}</h3>
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{top: 8, right: 12, bottom: 5, left: 0}}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4"/>
        {timed && <XAxis dataKey="time" tickFormatter={formatTime} minTickGap={54} tick={{fontSize:10,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false}/>}
        <YAxis domain={['auto','auto']} tickFormatter={rupees} width={94} tick={{fontSize:11,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false}/>
        <Tooltip formatter={value => [formatted(value), 'Price']}
          labelFormatter={time => timed ? formatTime(time) : ''}
          contentStyle={{background:'hsl(var(--card))',border:'1px solid hsl(var(--border))',borderRadius:12,color:'hsl(var(--foreground))'}}
          itemStyle={{color:'hsl(var(--foreground))'}} />
        <Line dataKey="price" stroke="#9384ff" strokeWidth={2} dot={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  </section>;
}
