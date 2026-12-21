import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { requireAuth } from '../auth';

const transactionRoutes = new Hono<AppEnv>();
transactionRoutes.use('*', requireAuth);

transactionRoutes.get('/', async (c) => {
  const user = c.get('user');
  const type = c.req.query('type');
  const category = c.req.query('category');
  let sql = 'SELECT transaction_id, user_id, type, amount, category, description, date, receipt_url, created_at FROM transactions WHERE user_id = ?';
  const params: (string | number)[] = [user.id];
  if (type) { sql += ' AND type = ?'; params.push(type); }
  if (category) { sql += ' AND category = ?'; params.push(category); }
  const limit = Number(c.req.query('limit'));
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number.isInteger(limit) && limit > 0 ? Math.min(limit, 1000) : 1000);
  const { results } = await c.env.DB.prepare(sql).bind(...params).all();
  return c.json(results);
});

transactionRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  if (!['income', 'expense'].includes(body.type) || !Number.isFinite(body.amount) ||
      body.amount <= 0 || typeof body.category !== 'string' || !body.category.trim() ||
      typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    return c.json({ detail: 'Invalid transaction' }, 400);
  }
  const transactionId = `txn_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const createdAt = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO transactions (transaction_id, user_id, type, amount, category, description, date, receipt_url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(transactionId, user.id, body.type, body.amount, body.category, body.description ?? null, body.date, body.receipt_url ?? null, createdAt).run();
  return c.json({ transaction_id: transactionId, user_id: user.id, ...body, created_at: createdAt });
});

transactionRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const result = await c.env.DB.prepare('DELETE FROM transactions WHERE transaction_id = ? AND user_id = ?').bind(id, user.id).run();
  if (!result.meta.changes) return c.json({ detail: 'Transaction not found' }, 404);
  return c.json({ message: 'Transaction deleted' });
});

transactionRoutes.get('/stats', async (c) => {
  const user = c.get('user');
  const { results } = await c.env.DB.prepare(
    `SELECT category, type, SUM(ROUND(amount * 100)) AS paise, COUNT(*) AS entries
     FROM transactions WHERE user_id = ? GROUP BY category, type`,
  ).bind(user.id).all<{ category: string; type: string; paise: number; entries: number }>();
  let income = 0;
  let expense = 0;
  let count = 0;
  const categories: Record<string, { expense: number }> = Object.create(null);
  for (const row of results) {
    count += row.entries;
    if (row.type === 'income') income += row.paise;
    if (row.type === 'expense') {
      expense += row.paise;
      categories[row.category] = { expense: row.paise / 100 };
    }
  }
  return c.json({
    total_income: income / 100,
    total_expense: expense / 100,
    balance: (income - expense) / 100,
    transaction_count: count,
    category_breakdown: categories,
  });
});

export default transactionRoutes;
