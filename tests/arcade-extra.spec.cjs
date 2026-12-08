const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "", supabasePublishableKey: "" };',
  }));
});

test("opens all ten new games and lists the two room games online", async ({ page }) => {
  const sections = {
    solo: ["knights-tour","peg-solitaire","word-scramble","higher-or-lower","pattern-recall","maze-runner"],
    board: ["isolation","three-stones","last-stone","breakthrough"],
  };
  for (const [section, games] of Object.entries(sections)) {
    for (const game of games) {
      await page.goto("/#" + section);
      await page.locator('main a[href="#' + section + '/' + game + '"]').click();
      await expect(page.locator("main [role=status]")).not.toBeEmpty();
    }
  }
  await page.goto("/#online");
  for (const game of ["isolation","last-stone"]) {
    await expect(page.locator('main a[href="#online/' + game + '"]')).toBeVisible();
  }
});

test("Peg Solitaire removes the jumped peg and restores progress", async ({ page }) => {
  await page.goto("/#solo/peg-solitaire");
  await page.getByRole("button", { name: "Row 2, column 4, peg" }).click();
  await page.getByRole("button", { name: "Row 4, column 4, hole" }).click();
  await expect(page.getByText("31 pegs left")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Row 3, column 4, hole" })).toBeVisible();
});

test("Taking the last stone loses and Isolation blocks the square left behind", async ({ page }) => {
  await page.goto("/#board/last-stone");
  for (let index = 0; index < 7; index++) await page.getByRole("button", { name: "Take 3", exact: true }).click();
  await expect(page.getByText("Player 2 wins! · 0 stones left")).toBeVisible();
  await page.goto("/#board/isolation");
  await page.getByRole("button", { name: "Row 1, column 2, empty" }).click();
  await expect(page.getByRole("button", { name: "Row 1, column 1, blocked" })).toBeDisabled();
  await expect(page.getByText("Player 2 to move")).toBeVisible();
});

test("Word Scramble handles guesses and Pattern Recall hides an increasing sequence", async ({ page }) => {
  await page.goto("/#solo/word-scramble");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "New puzzle" }).click();
  await page.getByLabel("Your word").fill("LEMON");
  await page.getByRole("button", { name: "Check word" }).click();
  await expect(page.getByText(/2 tries left/)).toBeVisible();
  await page.getByLabel("Your word").fill("orchard");
  await page.getByRole("button", { name: "Check word" }).click();
  await expect(page.getByText(/Correct!/)).toBeVisible();
  await page.getByRole("button", { name: "Next word" }).click();
  await expect(page.getByText(/Word 2 \/ 5/)).toBeVisible();
  await page.goto("/#solo/pattern-recall");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "New puzzle" }).click();
  await page.getByRole("button", { name: "Hide pattern" }).click();
  await expect(page.getByText("Repeat the pattern · 3 colours")).toBeVisible();
  await expect(page.locator(".puzzle-board button")).toHaveCount(0);
  for (let pick = 0; pick < 3; pick++) await page.getByRole("button", { name: "Amber", exact: true }).click();
  await expect(page.getByText("Study the pattern · 4 colours")).toBeVisible();
});

test("Higher or Lower updates the count and Maze Runner recognizes its exit", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "gameo:progress:guest";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      maze: { state: { floors: [0,1,2,3,4,5,6,13,20,27,34,41,48], position: 41, moves: 11 } },
    }));
  });
  await page.goto("/#solo/higher-or-lower");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "New puzzle" }).click();
  await page.evaluate(() => { Math.random = () => 0.99; });
  await page.getByRole("button", { name: "Higher", exact: true }).click();
  await expect(page.getByText(/1 correct/)).toBeVisible();
  await page.goto("/#solo/maze-runner");
  await page.getByRole("button", { name: "Row 7, column 7, exit" }).click();
  await expect(page.getByText("Exit reached in 12 moves!")).toBeVisible();
});

test("Three Stones detects alignment and Breakthrough detects the far edge", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "gameo:progress:guest";
    if (localStorage.getItem(key)) return;
    const cells = Array(36).fill(-1);
    cells[24] = 0;
    cells[26] = 1;
    localStorage.setItem(key, JSON.stringify({ breakthrough: { state: { cells, turn: 0, selected: null, winner: null } } }));
  });
  await page.goto("/#board/three-stones");
  for (const [row, column] of [[1,1],[2,1],[1,2],[2,2],[1,3]]) {
    await page.getByRole("button", { name: "Row " + row + ", column " + column + ", empty", exact: true }).click();
  }
  await expect(page.getByText("Player 1 wins!", { exact: true })).toBeVisible();
  await page.goto("/#board/breakthrough");
  await page.getByRole("button", { name: "Row 5, column 1, Player 1" }).click();
  await page.getByRole("button", { name: "Row 6, column 1, empty" }).click();
  await expect(page.getByText("Player 1 wins!", { exact: true })).toBeVisible();
});
