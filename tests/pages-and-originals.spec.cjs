const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: "window.GAMEO_CONFIG = { supabaseUrl: '', supabasePublishableKey: '' };",
  }));
});

test("all game tiles load from a GitHub Pages repository path", async ({ page, request }) => {
  const expected = { solo: 12, board: 15, online: 9 };
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const [category, count] of Object.entries(expected)) {
    await page.goto("/GameO/#" + category);
    const tiles = page.locator("main a.card");
    await expect(tiles).toHaveCount(count);
    for (const href of await tiles.evaluateAll(items => items.map(item => item.hash))) {
      await page.goto("/GameO/" + href);
      await expect(page.getByRole("link", { name: "Back", exact: true })).toHaveAttribute("href", "#" + category);
      await expect(page.locator("main > h1")).not.toBeEmpty();
    }
  }
  expect(errors).toEqual([]);
  for (const file of ["setup.sql", "tabletop.sql", "package.json", "tests/server.cjs"]) {
    expect((await request.get("/GameO/" + file)).status()).toBe(404);
  }
});

test("mobile drawer supports Escape and a game deep link survives reload", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/GameO/#board/chess?from=home");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(menu).toBeFocused();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chess", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Game library" })).toBeVisible();
});

test("Memory Match hides a mismatch and restores matched tiles", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "gameo:progress:guest";
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ solo: { state: { deck: [0,1,0,1,2,2,3,3,4,4,5,5,6,6,7,7], matched: [], moves: 0 } } }));
    }
  });
  await page.goto("/GameO/#solo/memory-match");
  await page.getByRole("button", { name: "Tile 1, face down" }).click();
  await page.getByRole("button", { name: "Tile 2, face down" }).click();
  await expect(page.getByRole("button", { name: "Tile 1, face down" })).toBeEnabled();
  await page.getByRole("button", { name: "Tile 1, face down" }).click();
  await page.getByRole("button", { name: "Tile 3, face down" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Tile 3, symbol 1" })).toBeDisabled();
  await expect(page.locator("#turn")).toHaveText("Moves: 2");
});

test("Four in a Row wins vertically and resets to an open board", async ({ page }) => {
  await page.goto("/GameO/#board/four-in-a-row");
  for (const column of [1,2,1,2,1,2,1]) {
    await page.getByRole("button", { name: "Row 1, column " + column + ", empty", exact: true }).click();
  }
  await expect(page.locator("#turn")).toHaveText("Player A wins!");
  await page.getByRole("button", { name: "New game", exact: true }).click();
  await expect(page.locator("#turn")).toHaveText("Player A to move");
  await expect(page.getByRole("button", { name: "Row 6, column 1, empty" })).toBeDisabled();
});

test("Market Mile buys a property and charges the opponent a toll", async ({ page }) => {
  await page.goto("/GameO/#board/market-mile");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "Roll die" }).click();
  await page.getByRole("button", { name: "Buy for 3 coins" }).click();
  await expect(page.getByText("3 coins · P1")).toBeVisible();
  await page.getByRole("button", { name: "Roll die" }).click();
  await expect(page.getByText(/paid a toll at Bakery/)).toBeVisible();
  await expect(page.getByText(/14 coins · 17 total/)).toBeVisible();
});
