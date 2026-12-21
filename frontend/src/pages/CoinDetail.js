import QuoteChart from '../components/QuoteChart';
import { rupees, cryptoQuoteTime } from '../utils/quotes';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AppLayout from '../components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { ArrowLeft, TrendingUp, TrendingDown, Sparkles, Globe, RefreshCw, BarChart3, Activity, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

const API_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

const StatCard = ({ label, value, color }) => (
    <Card className="glass"><CardContent className="p-3">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        <p className={`font-mono font-semibold text-sm ${color || ''}`}>{value}</p>
    </CardContent></Card>
);

const CoinDetail = () => {
    const { coinId } = useParams();
    const navigate = useNavigate();
    const { user, loading, getAuthToken } = useAuth();
    const [coin, setCoin] = useState(null);
    const [fallback, setFallback] = useState(null);
    const [rupeeHistory, setRupeeHistory] = useState(null);
    const [loadingCoin, setLoadingCoin] = useState(true);
    const [prediction, setPrediction] = useState(null);
    const [loadingPrediction, setLoadingPrediction] = useState(false);
    const [activeTab, setActiveTab] = useState('chart');

    useEffect(() => { if (!loading && !user) navigate('/sign-in'); }, [user, loading, navigate]);

    useEffect(() => {
        const controller = new AbortController();
        setFallback(null);
        setRupeeHistory(null);
        const id = encodeURIComponent(coinId);
        const fetchJson = async (url) => {
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6500)]);
            const response = await fetch(url, {signal});
            if (!response.ok) throw new Error('Price history unavailable');
            return response.json();
        };

        // The markets sparkline can use the provider's default currency.
        // This endpoint requests an explicit INR series and returns timestamps.
        fetchJson(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=inr&days=7`)
            .then(({prices}) => {
                if (Array.isArray(prices) && !controller.signal.aborted) {
                    setRupeeHistory({id:coinId, prices:prices.map(([time,price]) => ({time,price}))});
                }
            })
            .catch(() => {});
        fetchJson(`${API_BASE}/markets/crypto/history/${id}`)
            .then(data => { if (!controller.signal.aborted) setFallback({...data, id:coinId}); })
            .catch(() => {});
        return () => controller.abort();
    }, [coinId]);

    // Fetch from Worker /markets/crypto (cached, rate-limit-proof) + CoinGecko metadata
    const fetchCoin = useCallback(async () => {
        try {
            setLoadingCoin(true);

            let priceData = null;
            try {
                const res = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=inr&ids=${encodeURIComponent(coinId)}&sparkline=false`, {signal:AbortSignal.timeout(5000)});
                if (res.ok) [priceData] = await res.json();
            } catch { /* Try the Worker. */ }
            if (!priceData) {
                const res = await fetch(`${API_BASE}/markets/crypto?limit=100`, {signal:AbortSignal.timeout(6000)});
                if (res.ok) priceData = (await res.json()).find(c => c.id === coinId || c.symbol === coinId);
            }

            // 3. Get metadata from CoinGecko /coins/{id} (description, links, image)
            let metadata = {};
            try {
                const metaRes = await fetch(`https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`, {signal:AbortSignal.timeout(4000)});
                if (metaRes.ok) {
                    metadata = await metaRes.json();
                }
            } catch {}

            // Merge: priceData has live prices, metadata has description/links
            const merged = {
                id: coinId,
                quote: priceData || {},
                symbol: priceData?.symbol || metadata?.symbol || coinId,
                name: priceData?.name || metadata?.name || coinId,
                image: { large: priceData?.image || metadata?.image?.large || '' },
                market_data: {
                    current_price: { inr: priceData?.current_price },
                    price_change_percentage_24h: priceData?.price_change_percentage_24h,
                    high_24h: { inr: priceData?.high_24h },
                    low_24h: { inr: priceData?.low_24h },
                    market_cap: { inr: priceData?.market_cap },
                    total_volume: { inr: priceData?.total_volume },
                    ath: { inr: metadata?.market_data?.ath?.inr },
                    ath_change_percentage: { inr: metadata?.market_data?.ath_change_percentage?.inr },
                },
                market_cap_rank: priceData?.market_cap_rank || metadata?.market_cap_rank,
                description: metadata?.description || { en: '' },
                links: metadata?.links || {},
            };

            setCoin(merged);
        } catch (e) {
            console.error('CoinDetail fetch error:', e);
            toast.error('Failed to load coin data');
        } finally {
            setLoadingCoin(false);
        }
    }, [coinId]);

    useEffect(() => { if (user) fetchCoin(); }, [user, fetchCoin]);

    // Auto-refresh price every 30s
    useEffect(() => {
        if (!user) return;
        const i = setInterval(() => { if (!document.hidden) fetchCoin(); }, 30000);
        return () => clearInterval(i);
    }, [user, fetchCoin]);

    const fetchPrediction = async () => {
        if (loadingPrediction) return;
        setLoadingPrediction(true);
        try {
            const token = await getAuthToken();
            const headers = {};
            if (token) headers.Authorization = `Bearer ${token}`;
            const res = await fetch(`${API_BASE}/markets/crypto/predict/${coin.symbol}`, { headers });
            const data = await res.json();
            setPrediction(data.prediction);
        } catch { toast.error('Prediction failed'); }
        finally { setLoadingPrediction(false); }
    };

    if (loading || (loadingCoin && !coin)) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        </div>
    );
    if (!coin) return null;

    const m = coin?.market_data || {};
    const price = m?.current_price?.inr ?? 0;
    const history = fallback?.id === coinId ? fallback : null;
    const change24h = m.price_change_percentage_24h ?? history?.change;
    const high24h = m.high_24h?.inr ?? history?.high;
    const low24h = m.low_24h?.inr ?? history?.low;
    const isUp = change24h >= 0;
    const inrHistory = rupeeHistory?.id === coinId ? rupeeHistory.prices : undefined;
    const hasNativeHistory = inrHistory?.length > 1;
    const athChange = m.ath_change_percentage?.inr;

    const TABS = [
        { id: 'chart', label: 'Chart', icon: BarChart3 },
        { id: 'ai', label: 'AI Prediction', icon: Sparkles },
    ];

    return (
        <AppLayout>
            <button onClick={() => navigate('/markets')} className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 text-sm transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back to Markets
            </button>

            <div className="glass rounded-xl p-4 mb-4">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <img src={coin.image?.large} alt={coin.name} className="w-14 h-14 rounded-full ring-2 ring-primary/20" onError={e => e.target.style.display='none'} />
                        <div>
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h1 className="text-lg font-semibold">{coin.name}</h1>
                                <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground text-xs font-mono">{coin.symbol?.toUpperCase()}</span>
                                {coin.market_cap_rank && <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-bold">#{coin.market_cap_rank}</span>}
                            </div>
                            <div className="flex items-baseline gap-3 flex-wrap">
                                <span className="text-2xl font-mono font-bold">{rupees(price > 0 ? price : NaN)}</span>
                                {Number.isFinite(change24h) && <span className={`flex items-center gap-1 text-lg font-semibold ${isUp ? 'text-emerald-500' : 'text-rose-500'}`}>
                                    {isUp ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                    {(isUp ? '+' : '') + change24h.toFixed(2) + '% · 24h'}
                                </span>}
                            </div>
                            <p className="text-xs text-muted-foreground">{cryptoQuoteTime(coin.quote)}</p>
                        </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                        <Button onClick={fetchCoin} variant="outline" size="sm"><RefreshCw className="w-4 h-4" /></Button>
                        {coin.links?.homepage?.[0] && (
                            <a href={coin.links.homepage[0]} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm" className="gap-1"><Globe className="w-4 h-4" />Website</Button>
                            </a>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <StatCard label="24H High" value={rupees(high24h)} />
                <StatCard label="24H Low" value={rupees(low24h)} />
                <StatCard label="Market Cap" value={rupees(m.market_cap?.inr)} />
                <StatCard label="24H Turnover" value={rupees(m.total_volume?.inr)} />
                <StatCard label="All-time High" value={rupees(m.ath?.inr)} />
                <StatCard label="Change from All-time High" value={Number.isFinite(athChange) ? athChange.toFixed(1) + '%' : 'Unavailable'} />
                <StatCard label="Rank" value={coin.market_cap_rank ? `#${coin.market_cap_rank}` : 'Unavailable'} />
            </div>

            <div className="flex gap-2 mb-4 flex-wrap">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <button key={id} onClick={() => { setActiveTab(id); if (id === 'ai' && !prediction) fetchPrediction(); }}
                        className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === id ? 'bg-primary text-primary-foreground' : 'glass hover:bg-accent'}`}>
                        <Icon className="w-4 h-4" />{label}
                    </button>
                ))}
            </div>

            <Card className="glass mb-6 overflow-hidden">
                <CardContent className="p-0">
                    {activeTab === 'chart' && <QuoteChart prices={hasNativeHistory ? inrHistory : history?.prices} label="Seven-day price history" source={hasNativeHistory ? "CoinGecko" : "Coinbase · Converted at the latest available exchange rate"} />}
                    {activeTab === 'ai' && (
                        <div className="p-6">
                            {loadingPrediction ? (
                                <div className="flex items-center gap-3 py-12 justify-center">
                                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
                                    <p className="text-muted-foreground">Analyzing {coin.name}...</p>
                                </div>
                            ) : prediction ? (
                                <div className="space-y-4">
                                    <div className="prose prose-sm dark:prose-invert max-w-none"><ReactMarkdown>{prediction}</ReactMarkdown></div>
                                    <Button variant="outline" size="sm" onClick={() => { setPrediction(null); fetchPrediction(); }} className="gap-1"><RefreshCw className="w-4 h-4" />Refresh</Button>
                                    <p className="text-xs text-muted-foreground p-3 rounded-lg bg-muted">⚠️ AI-generated analysis only. Not financial advice.</p>
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary opacity-50" />
                                    <p className="text-muted-foreground mb-4">Get AI analysis for {coin.name}</p>
                                    <Button onClick={fetchPrediction} className="gap-2"><Sparkles className="w-4 h-4" />Generate AI Prediction</Button>
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

            {coin.description?.en && (
                <Card className="glass mb-6">
                    <CardHeader><CardTitle>About {coin.name}</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground leading-relaxed">{coin.description.en.replace(/<[^>]*>/g, '').slice(0, 600)}...</p>
                    </CardContent>
                </Card>
            )}
        </AppLayout>
    );
};

export default CoinDetail;
