import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AppLayout from '../components/layout/AppLayout';
import { api } from '../utils/api';
import { fetchTopCrypto } from '../utils/cryptoData';
import { ArrowDownLeft, ArrowUpRight, Wallet, Receipt, RefreshCw, Plus, ArrowRight } from 'lucide-react';
import './Dashboard.css';
import { rupees as inr, cryptoQuoteTime } from '../utils/quotes';


const palette = ['#9384ff', '#47dabc', '#ffad75', '#54abfa', '#fb81aa', '#b6cbe5'];

function Spending({ stats }) {
  const rows = Object.entries(stats?.category_breakdown || {})
    .map(([name, entry]) => ({ name, amount: entry.expense }))
    .filter(row => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  if (rows.length > 5) {
    const rest = rows.splice(5);
    rows.push({ name: 'Remaining categories', amount: rest.reduce((sum, row) => sum + row.amount, 0) });
  }
  let end = 0;
  const segments = rows.map(({ amount }, i) => {
    const start = end;
    end += amount * 100 / total;
    return palette[i] + ' ' + start + '% ' + end + '%';
  });
  return <section className="dash-panel" data-testid="category-chart-card">
    <h2>Spending by category</h2>
    <div className="spending-grid">
      <div className="spending-ring" aria-hidden="true" style={total ? { background: 'conic-gradient(' + segments.join(',') + ')' } : {}}>
        <div><strong>{rows.length ? Math.round(100 * rows[0].amount / total) + '%' : '—'}</strong><span>{rows[0] ? rows[0].name + ' share' : 'Expenses'}</span></div>
      </div>
      {rows.length ? <ul>{rows.map(({name, amount}, i) =>
        <li key={name}><i style={{background:palette[i]}}/><span>{name} <small className="whitespace-nowrap">· {Math.round(100 * amount / total)}%</small></span><b>{inr(amount)}</b></li>
      )}</ul> : <p className="text-sm text-muted-foreground">{stats ? 'Your first expense will appear here.' : 'No data yet'}</p>}
    </div>
  </section>;
}

const sampleTransactions = [
  { date: '12 May', category: 'Food', description: 'Groceries', amount: 3200, type: 'expense' },
  { date: '09 May', category: 'Travel', description: 'Train tickets', amount: 4000, type: 'expense' },
  { date: '02 May', category: 'Housing', description: 'Rent', amount: 30000, type: 'expense' },
  { date: '01 May', category: 'Salary', amount: 82000, type: 'income' },
];
const sampleStats = {
  balance: 44800, total_income: 82000, total_expense: 37200, transaction_count: 4,
  category_breakdown: { Food: { expense: 3200 }, Travel: { expense: 4000 }, Housing: { expense: 30000 } },
};

const Dashboard = ({ demo = false }) => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [failed, setFailed] = useState(false);
  const [stats, setStats] = useState(demo ? sampleStats : null);
  const [transactions, setTransactions] = useState(demo ? sampleTransactions : []);
  const [cryptoData, setCryptoData] = useState([]);
  const [cryptoLoading, setCryptoLoading] = useState(true);
  const [cryptoError, setCryptoError] = useState(false);
  const [cryptoUpdated, setCryptoUpdated] = useState(null);

useEffect(() => {
  if (!demo && user) fetchDashboardData();
  if (demo || user) fetchCrypto();
  if (!demo && !user) return;
  const timer = setInterval(() => { if (!document.hidden) fetchCrypto(); }, 60000);
  return () => clearInterval(timer);
}, [user, demo]);

const fetchCrypto = async () => {
  setCryptoLoading(true);
  setCryptoError(false);
  try {
    const data = await fetchTopCrypto(6, false);
    if (data?.length && data[0].current_price > 0) {
      setCryptoData(data);
      setCryptoUpdated(new Date());
    } else {
      setCryptoError(true);
    }
  } catch (e) {
    console.error('Crypto fetch error:', e);
    setCryptoError(true);
  } finally {
    setCryptoLoading(false);
  }
};

const fetchDashboardData = async () => {
  try {
    const [statsRes, transactionsRes] = await Promise.all([
      api.getTransactionStats(),
      api.getTransactions({ limit: 5 }),
    ]);
    setFailed(false);
    setStats(statsRes.data);
    setTransactions(transactionsRes.data.slice(0, 5));
  } catch (error) {
    setFailed(true);
    console.error('Dashboard data fetch error:', error);
  }
};

  if (loading && !demo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" data-testid="dashboard-loading"></div>
      </div>
    );
  }

  const cards = [
    ['Recorded balance', stats?.balance, Wallet, 'balance'],
    ['Income', stats?.total_income, ArrowDownLeft, 'income'],
    ['Expenses', stats?.total_expense, ArrowUpRight, 'expense'],
    ['Transactions', stats?.transaction_count, Receipt, 'activity'],
  ];

  return (
    <AppLayout title={demo ? 'Sample dashboard' : 'Dashboard'}>
      <div className="dashboard-grid">
        {demo && <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Sample transactions · Real market quotes</span>
          <button className="font-bold text-primary shrink-0" onClick={() => navigate(user ? '/dashboard' : '/sign-in')}>{user ? 'My dashboard' : 'Sign in'} →</button>
        </div>}
        {failed && <p role="alert">Could not load transactions. <button className="underline" onClick={fetchDashboardData}>Retry</button></p>}
        <section className="money-grid" aria-label="Account totals">
          {cards.map(([name, amount, Icon, style], i) => {
            const value = stats ? (i === 3 ? String(amount || 0) : inr(amount || 0)) : '—';
            return <div className={'money-tile ' + style} key={name} data-testid={'stat-card-' + i}>
              <div><Icon size={17} /><span>{name}</span></div>
              <strong style={{'--digits': value.length}} data-testid={'stat-value-' + i}>{value}</strong>
            </div>;
          })}
        </section>
        {stats && <p className="text-xs sm:text-sm text-muted-foreground" data-testid="balance-explanation">
          <strong>{inr(stats.total_income || 0)}</strong> recorded income − <strong>{inr(stats.total_expense || 0)}</strong> recorded expenses = <strong>{inr(stats.balance || 0)}</strong>.
        </p>}
        {!demo && <div className="dash-actions">
          <button onClick={() => navigate('/transactions', {state: { add: true }})}><Plus size={17}/>Add transaction</button>
          <button onClick={() => navigate('/portfolio')}><Wallet size={16}/>Portfolio</button>
        </div>}
        <div className="dashboard-details">
          <Spending stats={stats}/>
          <section className="dash-panel" data-testid="recent-transactions-card">
            <div className="panel-heading"><h2>Recent activity</h2>
              {!demo && <button onClick={() => navigate('/transactions')}>View all <ArrowRight size={14}/></button>}
            </div>
            {transactions.length ? transactions.map((txn, index) => {
              const incoming = txn.type === 'income';
              const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
              return <div key={txn.transaction_id || index} className="activity-row" data-testid={'transaction-item-' + index}>
                <span className={incoming ? 'income' : 'expense'}><Icon size={17}/></span>
                <div className="min-w-0"><p className="truncate font-semibold">{txn.description || txn.category}</p>
                  <p className="text-xs text-muted-foreground">{txn.date}</p></div>
                <strong className={incoming ? 'income' : ''}>{incoming ? '+' : '−'}{inr(txn.amount || 0)}</strong>
              </div>;
            }) : <p className="py-5 text-sm text-muted-foreground">{stats ? 'No transactions yet.' : 'No transactions to show.'}</p>}
          </section>
        </div>
        <section className="dash-panel" data-testid="crypto-prices-card">
          <div className="panel-heading">
            <h2>Crypto prices</h2>
            <button onClick={fetchCrypto} disabled={cryptoLoading}><RefreshCw size={14} className={cryptoLoading ? 'animate-spin' : ''}/>Refresh</button>
          </div>
          {cryptoUpdated && !cryptoError && <p className="text-xs text-muted-foreground">Fetched {cryptoUpdated.toLocaleTimeString()}</p>}
          {cryptoError ? <p className="py-4 text-sm">Prices unavailable. Refresh to retry.</p> :
            <div className="quote-grid">
              {cryptoData.map((coin, index) => {
                const change = coin.price_change_percentage_24h;
                return <div key={coin.id || index} data-testid={'crypto-card-' + index}>
                  <div className="flex items-center gap-2">
                    <img loading="lazy" src={coin.image} alt="" width="22" height="22" onError={e => e.target.style.display='none'}/>
                    <b>{coin.symbol?.toUpperCase()}</b>
                  </div>
                  <strong>{inr(coin.current_price)}</strong>
                  <span className={change >= 0 ? 'income' : 'expense'}>{change == null ? '—' : (change > 0 ? '+' : '') + change.toFixed(2) + '%'} · 24h</span>
                  <span className="text-muted-foreground">{cryptoQuoteTime(coin)}</span>
                </div>;
              })}
            </div>}
        </section>
      </div>
    </AppLayout>
  );
};

export default Dashboard;
