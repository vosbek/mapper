import { test, expect } from '@playwright/test';
import { startTestServer, scanFixture } from './helpers.js';
import type { TestServer } from './helpers.js';

let ctx: TestServer;

test.beforeAll(async () => {
  ctx = await startTestServer();
  // Scan the node-app fixture (has express, stripe, pg, ioredis, @aws-sdk/client-s3)
  await scanFixture('node-app', ctx.db, ctx.server);
});

test.afterAll(() => {
  ctx?.cleanup();
});

test('page title contains "beautiful"', async ({ page }) => {
  await page.goto(ctx.url);
  await expect(page).toHaveTitle(/beautiful/i);
});

test('graph renders SVG nodes after scan', async ({ page }) => {
  await page.goto(ctx.url);

  // Wait for the SVG graph to render — nodes appear as <circle> elements inside <g> groups
  const svgLocator = page.locator('svg');
  await expect(svgLocator).toBeVisible({ timeout: 15_000 });

  // After scan, graph nodes should be rendered as circles
  const circles = page.locator('svg circle');
  await expect(circles.first()).toBeVisible({ timeout: 15_000 });

  // Should have more than 1 circle (repo node + integration nodes)
  const count = await circles.count();
  expect(count).toBeGreaterThan(1);
});

test('node labels appear in SVG', async ({ page }) => {
  await page.goto(ctx.url);

  // Wait for graph
  const circles = page.locator('svg circle');
  await expect(circles.first()).toBeVisible({ timeout: 15_000 });

  // Text labels should include the repo name "node-app"
  const textContent = await page.locator('svg text').allTextContents();
  const hasNodeApp = textContent.some((t) => t.toLowerCase().includes('node-app'));
  expect(hasNodeApp).toBe(true);
});

test('empty state is not shown after scan', async ({ page }) => {
  await page.goto(ctx.url);

  // Wait for graph to render
  const circles = page.locator('svg circle');
  await expect(circles.first()).toBeVisible({ timeout: 15_000 });

  // "Waiting for scan data" should not be visible once graph has data
  await expect(page.getByText(/waiting for scan data/i)).not.toBeVisible();
});

test('clicking a repo node shows the detail panel', async ({ page }) => {
  await page.goto(ctx.url);

  // Wait for graph
  const circles = page.locator('svg circle');
  await expect(circles.first()).toBeVisible({ timeout: 15_000 });

  // Find "node-app" text label in SVG — click on the nearby group element
  const nodeLabels = page.locator('svg text');
  await expect(nodeLabels.first()).toBeVisible({ timeout: 15_000 });

  const allTexts = await nodeLabels.allTextContents();
  const nodeAppIndex = allTexts.findIndex((t) => t.toLowerCase().includes('node-app'));
  expect(nodeAppIndex).toBeGreaterThanOrEqual(0);

  // Click the corresponding SVG group (node-app is the repo node — first node)
  // The SVG structure is: g > g[cursor=pointer] > circle + text
  const nodeGroups = page.locator('svg g[style*="cursor: pointer"], svg g[style*="cursor:pointer"]');
  const groupCount = await nodeGroups.count();
  expect(groupCount).toBeGreaterThan(0);

  // Click on the first node group (repo node)
  await nodeGroups.first().click();

  // Detail panel should appear with the repo name
  const detailPanel = page.locator('div').filter({ hasText: /node-app/i }).last();
  await expect(detailPanel).toBeVisible({ timeout: 5_000 });
});

test('detail panel shows integration categories after clicking repo node', async ({ page }) => {
  await page.goto(ctx.url);

  // Wait for graph
  const circles = page.locator('svg circle');
  await expect(circles.first()).toBeVisible({ timeout: 15_000 });

  // Click the first cursor-pointer group — the D3 nodes are appended in data order,
  // and the repo node is the first element in the data array.
  const nodeGroups = page.locator('svg g[style*="cursor: pointer"], svg g[style*="cursor:pointer"]');
  await expect(nodeGroups.first()).toBeVisible({ timeout: 10_000 });
  await nodeGroups.first().click();

  // Wait for the detail panel to appear — it has the close button (×)
  const closeBtn = page.locator('button[aria-label="Close panel"]');
  await expect(closeBtn).toBeVisible({ timeout: 5_000 });

  // The detail panel shows categories. GROUP_LABELS in RepoDetailPanel are title-case
  // (CSS text-transform:uppercase is purely visual; DOM text is title-case).
  // node-app fixture: express/stripe/pg/ioredis/@aws-sdk (package.json) + docker-compose services
  const categoryLabels = [
    'Dependencies',
    'Databases',
    'APIs',
    'Services',
    'Queues',
    'Storage',
    'Auth',
  ];

  // Check which categories are present via evaluate (bypasses visibility issues).
  // Use textContent (not innerText) to get DOM text before CSS text-transform is applied.
  const bodyTextContent = await page.evaluate(() => document.body.textContent ?? '');
  const foundCategory = categoryLabels.some((label) => bodyTextContent.includes(label));
  expect(foundCategory).toBe(true);
});
