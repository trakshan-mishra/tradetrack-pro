import { test, expect } from '@playwright/test';

const app = 'http://127.0.0.1:4173';
const account = { localId: 'fixture', email: 'test@example.com', emailVerified: true };
const session = { ...account, idToken: 'fixture-token', refreshToken: 'fixture-refresh', expiresIn: '3600' };

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === app) return route.continue();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const respond = (json: unknown) => route.fulfill({ headers, json });
    if (route.request().method() === 'OPTIONS') return respond({});
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (url.pathname.endsWith(':lookup')) return respond({ users: [account] });
      if (url.pathname.endsWith(':signInWithPassword') || url.pathname.endsWith(':signUp')) return respond(session);
      if (url.pathname.endsWith(':sendOobCode')) return respond({ email: account.email });
      return respond({});
    }
    if (url.pathname === '/api/auth/sync') return respond({user: { id: account.localId, name: 'Test', email: account.email }});
    if (url.pathname === '/api/transactions/stats') return respond({ balance: 123456, transaction_count: 2 });
    if (url.pathname === '/api/transactions') return respond([]);
    if (url.hostname === 'open.er-api.com') return respond({rates:{INR:85}});
    if (url.hostname === 'api.coingecko.com') return respond([{id:'bitcoin',symbol:'btc',name:'Bitcoin',current_price:5000000}]);
    return route.abort();
  });
});

test('public pages fit and switch modes', async ({ page }) => {
  await page.goto(app);
  await page.getByRole('button',{name:'Year'}).click();
  await expect(page.getByRole('button',{name:'Year'})).toHaveAttribute('aria-pressed','true');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({width,height:800});
    expect(await page.locator('.public-shell').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  }
  await page.getByRole('link',{name:'Create account'}).click();
  await page.setViewportSize({width:320,height:640});
  await expect(page.getByRole('button',{name:'Phone'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible();
  await page.getByRole('link',{name:/Already/}).click();
  await page.getByText('Forgot password?').click();
  await page.getByLabel('Email address').fill(account.email);
  await page.getByText('Send reset link').click();
  await expect(page.getByRole('status')).toContainText('inbox');
});

for (const signup of [true,false]) test(signup ? 'email signup' : 'protected route and sign in', async ({ page }) => {
  await page.goto(app + (signup ? '/sign-up' : '/dashboard'));
  await expect(page).toHaveURL(app + (signup ? '/sign-up' : '/sign-in'));
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  const request = page.waitForRequest('**/api/transactions?limit=5', { timeout: 10000 });
  await page.getByRole('button',{ name: signup ? 'Create account' : 'Sign in', exact:true }).click();
  expect((await request).headers().authorization).toBe('Bearer fixture-token');
  await expect(page.getByTestId('stat-value-0')).toHaveText('₹1,23,456');
  for (const width of [320,390,768,1024,1440]) {
    await page.setViewportSize({width,height:780});
    const main = page.locator('main');
    expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    if (width < 1024) {
      await expect(page.getByTestId('menu-button')).toBeVisible();
      expect(await main.evaluate(el => parseInt(getComputedStyle(el).paddingBottom))).toBeGreaterThan(56);
    }
  }
  await page.reload();
  await expect(page.getByTestId('stat-value-0')).toHaveText('₹1,23,456');
  await page.getByText(/Log out|Logout|Sign Out/i).first().click();
  await expect(page).toHaveURL(app + '/sign-in');
});

test('sample dashboard does not fetch private records', async ({page}) => {
  const privateRequests: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/transactions')) privateRequests.push(req.url());
  });
  await page.goto(app + '/demo');
  await expect(page.getByTestId('stat-value-0')).toHaveText('₹44,800');
  await expect(page.getByText('Groceries')).toBeVisible();
  expect(privateRequests).toEqual([]);
});
