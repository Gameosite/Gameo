const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "", supabasePublishableKey: "" };',
  }));
});

function square(page, name) {
  return page.getByRole("button", { name: new RegExp("^" + name + ",") });
}

async function move(page, from, to) {
  await square(page, from).click();
  await square(page, to).click();
}

test("Chess enforces legal moves, shows checkmate, and restores the match", async ({ page }) => {
  await page.goto("/#board");
  await page.getByRole("link", { name: /^Chess/ }).click();
  await expect(page.getByRole("heading", { name: "Chess" })).toBeVisible();
  await square(page, "f2").click();
  await expect(square(page, "f5")).toBeDisabled();
  await square(page, "f3").click();
  await move(page, "e7", "e5");
  await move(page, "g2", "g4");
  await move(page, "d8", "h4");
  await expect(page.getByRole("status").filter({ hasText: /checkmate/ })).toHaveText("Black wins by checkmate.");
  await page.reload();
  await expect(page.getByText("Black wins by checkmate.")).toBeVisible();
  await expect(square(page, "h4")).toHaveAccessibleName("h4, black queen");
});

test("Reversi highlights legal placements and flips a trapped disc", async ({ page }) => {
  await page.goto("/#board/reversi");
  await expect(square(page, "a8")).toBeDisabled();
  await square(page, "d6").click();
  await expect(square(page, "d5")).toHaveAccessibleName("d5, black disc");
  await expect(page.getByText(/White to move.*Black 4/)).toBeVisible();
});

test("Draughts requires and preserves a chain of captures", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "gameo:progress:guest";
    if (localStorage.getItem(key)) return;
    const cells = Array(64).fill(null);
    cells[17] = { side: "dark", king: false };
    for (const index of [26,44,55]) cells[index] = { side: "light", king: false };
    const state = { cells, turn: "dark", chain: null, outcome: "", quiet: 0, history: [] };
    localStorage.setItem(key, JSON.stringify({ draughts: { state } }));
  });
  await page.goto("/#board/draughts");
  await expect(page.getByText(/A capture is required/)).toBeVisible();
  await square(page, "b6").click();
  await expect(square(page, "a5")).toBeDisabled();
  await square(page, "d4").click();
  await expect(page.getByText(/Continue the capture/)).toBeVisible();
  await page.reload();
  await square(page, "f2").click();
  await expect(square(page, "e3")).toHaveAccessibleName("e3, empty");
  await expect(page.getByText(/Ivory to move/)).toBeVisible();
});
