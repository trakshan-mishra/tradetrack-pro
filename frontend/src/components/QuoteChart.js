import React from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { rupees } from '../utils/quotes';

export default function QuoteChart({ prices, label }) {
  if (!prices?.length) return <p className="p-5 text-sm text-muted-foreground">Price history unavailable.</p>;
  return <section className="p-4" aria-label={label}>
    <h3 className="mb-3 text-sm font-semibold">{label}</h3>
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={prices.map(price => ({price}))}>
        <YAxis domain={['auto','auto']} hide />
        <Tooltip formatter={value => [rupees(value), 'Price']} />
        <Line dataKey="price" stroke="#9384ff" strokeWidth={2} dot={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  </section>;
}
