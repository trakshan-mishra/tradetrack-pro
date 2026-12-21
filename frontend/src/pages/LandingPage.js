import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Moon, Sun, TrendingUp, Wallet, ChartColumn, Receipt } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { Button } from '../components/ui/button';

const periods = {
  Week: [12, 22, 18, 34, 25, 30, 42],
  Month: [21, 30, 28, 42, 26, 21, 41, 26, 23, 51, 40, 32, 53, 48, 44, 64, 58, 67, 49, 46, 62, 55, 77, 71, 83, 69, 74, 88],
  Year: [40, 26, 54, 36, 72, 60, 78, 57, 87, 69, 81, 96],
};

function Preview() {
  const [period, setPeriod] = useState('Month');
  const series = periods[period];
  const points = series.map((v, i) => [i * 400 / (series.length - 1), 118 - v].join(',')).join(' ');
  return (
    <section aria-label="Example balance" className="rounded-3xl border border-white/15 bg-[#151a31] text-white shadow-2xl p-5 sm:p-8">
      <div className="flex items-center justify-between text-sm text-indigo-100">
        <span>Available balance</span><span className="text-xs border border-white/20 rounded-full px-3 py-1">Sample</span>
      </div>
      <p className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">₹44,800</p>
      <div className="mt-4 flex gap-1">{Object.keys(periods).map(key =>
        <button key={key} aria-pressed={key === period} onClick={() => setPeriod(key)}
          className="rounded-full px-3 py-1.5 text-xs text-indigo-100 aria-pressed:bg-indigo-500/30">{key}</button>)}</div>
      <svg viewBox="0 0 400 130" className="w-full my-4" role="img" aria-label={'Sample balance by ' + period.toLowerCase()}>
        <defs><linearGradient id="area" x2="0" y2="1"><stop stopColor="#818cf8" stopOpacity=".5"/><stop offset="1" stopColor="#818cf8" stopOpacity="0"/></linearGradient></defs>
        <path d="M0 30H400M0 70H400M0 110H400" stroke="#ffffff18" strokeDasharray="4 5"/>
        <polygon points={'0,130 ' + points + ' 400,130'} fill="url(#area)"/>
        <polyline points={points} fill="none" stroke="#a5b4fc" strokeWidth="3" strokeLinejoin="round"/>
      </svg>
      <div className="flex justify-between gap-2 border-t border-white/10 pt-5 text-sm text-slate-300">
        <div>Monthly income<p className="text-lg font-bold text-emerald-300">+₹82,000</p></div>
        <div>Monthly spend<p className="text-lg font-bold text-rose-300">−₹37,200</p></div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <div className="public-shell">
      <header className="max-w-6xl mx-auto flex flex-wrap gap-2 items-center justify-between px-4 sm:px-8 py-5">
        <Link to="/" className="flex items-center gap-2 font-bold sm:text-xl"><TrendingUp className="text-primary" />TradeTrack Pro</Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggleTheme}>{theme === 'dark' ? <Sun /> : <Moon />}</Button>
          <Button variant="outline" asChild className="rounded-full"><Link to="/sign-in">Sign in</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2 py-10 sm:py-16 lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-muted-foreground">Personal finance · India</p>
            <h1 className="mt-5 text-[clamp(2.4rem,6vw,4.6rem)] font-extrabold leading-[1.06] tracking-[-0.05em]">
              Know where<br/>your money <span className="text-indigo-600 dark:text-indigo-400">goes.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">Track income and spending in rupees, review recent transactions and follow the markets from one dashboard.</p>
            <div className="flex flex-wrap items-center gap-5 mt-8">
              <Button asChild className="rounded-full h-12 px-6 bg-indigo-600 hover:bg-indigo-700 text-white"><Link to="/sign-up">Create account <ArrowRight /></Link></Button>
              <Link to="/demo" className="inline-flex items-center text-sm font-semibold underline underline-offset-4">View demo</Link>
            </div>
          </div>
          <Preview />
        </div>
        <section className="border-t grid sm:grid-cols-3 gap-8 py-10">
          {[[Wallet, 'Cash flow', 'Compare earnings and expenses.'], [Receipt, 'Transactions', 'Find purchases by category.'], [ChartColumn, 'Markets', 'Check prices and daily changes.']].map(([Icon, title, copy]) =>
            <div key={title}><Icon className="mb-3 text-primary" /><h2 className="font-bold">{title}</h2><p className="text-muted-foreground text-sm mt-1">{copy}</p></div>)}
        </section>
      </main>
    </div>
  );
}
