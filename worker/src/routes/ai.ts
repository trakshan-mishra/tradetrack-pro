import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { verifyFirebaseToken } from '../auth';
import { needsCurrentPrice, verifiedCurrentPrice } from '../lib/current-prices';
import { callGemini, callLlm } from '../lib/gemini';
import { getPolymarketSentiment } from '../lib/polymarket';

async function optionalUserId(c: Context<AppEnv>): Promise<string> {
  const authorization = c.req.header('Authorization');
  if (!authorization?.startsWith('Bearer ')) return 'anonymous';
  try {
    const user = await verifyFirebaseToken(authorization.slice(7), c.env.FIREBASE_PROJECT_ID);
    return user.id;
  } catch {
    return 'anonymous';
  }
}

const aiRoutes = new Hono<AppEnv>();

aiRoutes.post('/chat', async (c) => {
  try {
    const body = await c.req.json();
    const sessionId = typeof body.session_id === 'string' && body.session_id ?
      body.session_id.slice(0, 100) : `sess_${crypto.randomUUID()}`;
    const query = typeof body.message === 'string' ? body.message.trim() : '';
    if (!query || query.length > 3000) return c.json({ response: 'Enter a message of up to 3,000 characters.' }, 400);
    const userId = await optionalUserId(c);
    const historyRow = userId !== 'anonymous' ? await c.env.DB.prepare(
      'SELECT messages FROM ai_chats WHERE session_id = ? AND user_id = ?',
    ).bind(sessionId, userId).first() : null;
    const messages: Array<{ role: string; content: string }> =
      historyRow ? JSON.parse(historyRow.messages as string).slice(-5) : [];
    messages.push({role:'user', content:query});
    const allKeys = [c.env.GEMINI_API_KEYS, c.env.GEMINI_API_KEY].filter(Boolean).join(',');
    const system = 'Explain financial concepts clearly. Express monetary figures in Indian rupees and measurements in metric units. Do not claim to have searched the web or give current prices, rates or breaking news from memory.';
    const response = needsCurrentPrice(query) ? await verifiedCurrentPrice(query) :
      await callGemini(c.env.AI, [{ role: 'user', content: system }, ...messages], false, allKeys || undefined);
    messages.push({ role: 'assistant', content: response });
    const trimmed = messages.slice(-20);
    if (userId !== 'anonymous') await c.env.DB.prepare(
      `INSERT INTO ai_chats (session_id, user_id, messages, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(session_id) DO UPDATE SET messages = excluded.messages, updated_at = excluded.updated_at
       WHERE ai_chats.user_id = excluded.user_id`,
    ).bind(sessionId, userId, JSON.stringify(trimmed), new Date().toISOString()).run();
    return c.json({ response, session_id: sessionId });
  } catch (e) {
    console.error('AI Chat error', e);
    return c.json({ response: 'Something went wrong. Please try again.', session_id: null });
  }
});

const aiMarketSearchRoute = new Hono<AppEnv>();

aiMarketSearchRoute.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const polyData = await getPolymarketSentiment(body.query);
    let polyContext = '';
    const markets = polyData.markets ?? [];
    if (markets.length) {
      polyContext = '\nPrediction Market Data (Polymarket):\n';
      for (const m of markets.slice(0, 3)) polyContext += `- ${m.question}\n`;
    }
    const prompt = `Research: ${body.query}
Asset type: ${body.asset_type ?? 'general'}
${polyContext}
Provide:
1. **Current Status** (live price/data)
2. **Technical Outlook** (support/resistance)
3. **Fundamental Analysis**
4. **Market Sentiment** (from news + prediction markets)
5. **Bull Case**
6. **Bear Case**
7. **Recommendation** (Buy/Sell/Hold with price targets)
8. **Risk Factors**`;
    const result = await callLlm(
      c.env.AI,
      'You are a financial research analyst. Use Indian rupees and metric units for all quoted values. Verify prices with dated sources.',
      prompt,
      { maxTokens: 4096, useSearch: true, geminiKeys: [c.env.GEMINI_API_KEYS, c.env.GEMINI_API_KEY].filter(Boolean).join(',') || undefined },
    );
    return c.json({ success: true, result, query: body.query, polymarket: polyData });
  } catch (e) {
    return c.json({ detail: String(e) }, 500);
  }
});

export { aiRoutes, aiMarketSearchRoute };
