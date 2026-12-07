const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "", supabasePublishableKey: "" };',
  }));
});

test("selects four named players, deals six cards each, and conceals hands on reload", async ({ page }) => {
  await page.goto("/#board");
  await page.getByRole("link", { name: /^Card Switch / }).click();
  await page.getByLabel("Player count").selectOption("4");
  for (const [index, name] of ["Alex", "Sam", "Morgan", "Riley"].entries()) {
    await page.getByLabel("Player " + (index + 1) + " name").fill(name);
  }
  await page.getByRole("button", { name: "Deal cards" }).click();
  await expect(page.getByText("Riley · 6 cards")).toBeVisible();
  await expect(page.getByText("Pass the device to Alex")).toBeVisible();
  await expect(page.getByRole("group", { name: /hand/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Show my hand" }).click();
  await expect(page.getByRole("group", { name: "Alex’s hand" }).getByRole("button")).toHaveCount(6);
  await page.reload();
  await expect(page.getByText("Pass the device to Alex")).toBeVisible();
  await page.getByRole("button", { name: "Show my hand" }).click();
  await page.getByRole("button", { name: "Draw and pass" }).click();
  await expect(page.getByText("Alex · 7 cards")).toBeVisible();
  await expect(page.getByText("Pass the device to Sam")).toBeVisible();
  await expect(page.getByRole("group", { name: /hand/ })).toHaveCount(0);
});

test("Echo keeps the turn, Shift changes the colour, and emptying a hand wins", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "gameo:progress:guest";
    if (localStorage.getItem(key)) return;
    const state = { phase: "handoff", names: ["Alex", "Sam"], deck: [8], discard: [2],
      suit: "ember", turn: 0, hands: [[0,12,52],[13]], note: "The first card is on the table." };
    localStorage.setItem(key, JSON.stringify({ switch: { state } }));
  });
  await page.goto("/#board/card-switch");
  await page.getByRole("button", { name: "Show my hand" }).click();
  await page.getByRole("button", { name: "Play Ember Echo" }).click();
  await expect(page.getByText("Alex’s turn")).toBeVisible();
  await expect(page.getByText(/Echo played/)).toBeVisible();
  await page.getByRole("button", { name: "Play Shift" }).click();
  await page.getByRole("button", { name: "Tide", exact: true }).click();
  await expect(page.getByText("Pass the device to Sam")).toBeVisible();
  await page.getByRole("button", { name: "Show my hand" }).click();
  await page.getByRole("button", { name: "Play Tide 1" }).click();
  await expect(page.getByText("Sam wins!")).toBeVisible();
});
