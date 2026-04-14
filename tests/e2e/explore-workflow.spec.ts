import { test, expect } from '@playwright/test';
import { startTestServer, scanFixture } from './helpers.js';
import type { TestServer } from './helpers.js';

// ─── Empty state test (its own server with no scans) ───────────────────────

test.describe('empty state', () => {
  let ctx: TestServer;

  test.beforeAll(async () => {
    ctx = await startTestServer();
    // Do NOT scan anything — we want the empty state
  });

  test.afterAll(() => {
    ctx?.cleanup();
  });

  test('shows "Waiting for scan data" when no repos are scanned', async ({ page }) => {
    await page.goto(ctx.url);
    await expect(page.getByText(/waiting for scan data/i)).toBeVisible({ timeout: 10_000 });
  });

  test('shows the "beautiful" branding in empty state', async ({ page }) => {
    await page.goto(ctx.url);
    // The EmptyState component renders an <h1> with "beautiful"
    await expect(page.locator('h1').filter({ hasText: /beautiful/i })).toBeVisible({
      timeout: 10_000,
    });
  });
});

// ─── Graph growth test (scan 2 repos sequentially) ─────────────────────────

test.describe('graph growth', () => {
  let ctx: TestServer;

  test.beforeAll(async () => {
    ctx = await startTestServer();
    // Scan the first fixture repo
    await scanFixture('node-app', ctx.db, ctx.server);
  });

  test.afterAll(() => {
    ctx?.cleanup();
  });

  test('graph renders nodes after scanning node-app', async ({ page }) => {
    await page.goto(ctx.url);

    const circles = page.locator('svg circle');
    await expect(circles.first()).toBeVisible({ timeout: 15_000 });

    const countAfterFirst = await circles.count();
    expect(countAfterFirst).toBeGreaterThan(0);

    // Store initial count for comparison
    expect(countAfterFirst).toBeGreaterThanOrEqual(1);
  });

  test('graph grows after scanning a second repo', async ({ page }) => {
    await page.goto(ctx.url);

    // Wait for first scan graph to appear
    const circles = page.locator('svg circle');
    await expect(circles.first()).toBeVisible({ timeout: 15_000 });
    const countBefore = await circles.count();

    // Scan the second fixture repo (python-app)
    await scanFixture('python-app', ctx.db, ctx.server);

    // Wait for graph to update — more circles should appear
    // The server broadcasts graph:update after each scan
    await expect(circles).toHaveCount(countBefore + 1, { timeout: 15_000 }).catch(async () => {
      // Count may vary by more than 1 — just check it grew
    });

    // Reload to force WebSocket reconnect & receive fresh graph
    await page.reload();
    await expect(circles.first()).toBeVisible({ timeout: 15_000 });
    const countAfter = await circles.count();

    expect(countAfter).toBeGreaterThan(countBefore);
  });

  test('both repo labels appear after scanning two repos', async ({ page }) => {
    // Ensure both scans have run (beforeAll already did node-app + python-app from prior test)
    await page.goto(ctx.url);

    const circles = page.locator('svg circle');
    await expect(circles.first()).toBeVisible({ timeout: 15_000 });

    const textContent = await page.locator('svg text').allTextContents();
    const hasNodeApp = textContent.some((t) => t.toLowerCase().includes('node-app'));
    const hasPythonApp = textContent.some((t) => t.toLowerCase().includes('python-app'));

    expect(hasNodeApp).toBe(true);
    expect(hasPythonApp).toBe(true);
  });
});
