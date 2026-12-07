const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "", supabasePublishableKey: "" };',
  }));
});

const solos = ["Lights Out", "Sliding Tiles", "Codebreaker", "Minefield", "Mini Sudoku"];
const matches = ["Nim", "Dice Sprint", "Dots and Boxes", "Five in a Row"];

test("lists all nine games in their intended categories", async ({ page }) => {
  await page.goto("/#solo");
  for (const name of solos) await expect(page.getByRole("link", { name: new RegExp("^" + name + " ") })).toBeVisible();
  for (const category of ["board", "online"]) {
    await page.goto("/#" + category);
    for (const name of matches) await expect(page.getByRole("link", { name: new RegExp("^" + name + " ") })).toBeVisible();
  }
  await page.getByRole("link", { name: /^Nim / }).click();
  await expect(page.getByRole("link", { name: "Sign in to play online" })).toBeVisible();
});

test("lights and sliding tiles save their first move", async ({ page }) => {
  await page.goto("/#solo/lights-out");
  await page.getByRole("button", { name: /^Row 3, column 3, (on|off)$/ }).click();
  await expect(page.getByText(/^1 moves$/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^1 moves$/)).toBeVisible();
  await page.goto("/#solo/sliding-tiles");
  await page.getByRole("group", { name: "Sliding Tiles board" }).locator("button:enabled").first().click();
  await expect(page.getByText(/^1 moves$/)).toBeVisible();
});

test("Codebreaker reports exact matches and Minefield protects the first dig", async ({ page }) => {
  await page.goto("/#solo/codebreaker");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "New puzzle" }).click();
  for (let index = 0; index < 4; index++) await page.getByRole("button", { name: "Add 1" }).click();
  await page.getByRole("button", { name: "Submit guess" }).click();
  await expect(page.getByText("Code cracked!")).toBeVisible();
  await expect(page.getByText(/4 exact, 0 misplaced/)).toBeVisible();
  await page.goto("/#solo/minefield");
  await page.getByRole("button", { name: "Row 4, column 4, hidden" }).click();
  await expect(page.getByRole("button", { name: "Row 4, column 4, 0 neighboring mines" })).toBeDisabled();
});

test("Mini Sudoku keeps clues fixed and saves entries", async ({ page }) => {
  await page.goto("/#solo/mini-sudoku");
  await expect(page.getByRole("button", { name: /^Row 1, column 1, / })).toBeDisabled();
  await page.getByRole("button", { name: "Row 1, column 2, empty" }).click();
  await page.getByRole("button", { name: "Enter 4" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Row 1, column 2, 4" })).toBeVisible();
});

test("Nim and Dice Sprint alternate turns after taking and banking", async ({ page }) => {
  await page.goto("/#board/nim");
  await page.getByRole("button", { name: "Take 3 from pile 1" }).click();
  await expect(page.getByText("Empty pile")).toBeVisible();
  await expect(page.getByText("Player 2 to move")).toBeVisible();
  await page.goto("/#board/dice-sprint");
  await page.evaluate(() => { Math.random = () => 0.99; });
  await page.getByRole("button", { name: "Roll die" }).click();
  await expect(page.getByText(/6 unbanked/)).toBeVisible();
  await page.getByRole("button", { name: "Bank points" }).click();
  await expect(page.getByText("Player 1 · 6 / 30")).toBeVisible();
  await expect(page.getByText("Player 2 to move")).toBeVisible();
});

test("Dots and Boxes awards an extra turn, and Five in a Row detects a win", async ({ page }) => {
  await page.goto("/#board/dots-and-boxes");
  for (const label of ["Horizontal edge at row 1, column 1", "Horizontal edge at row 2, column 1",
    "Vertical edge at row 1, column 1", "Vertical edge at row 1, column 2"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
  }
  await expect(page.getByText("Player 2 to move · 0–1 boxes")).toBeVisible();
  await page.goto("/#board/five-in-a-row");
  for (let column = 1; column <= 5; column++) {
    await page.getByRole("button", { name: "Row 1, column " + column + ", empty", exact: true }).click();
    if (column < 5) await page.getByRole("button", { name: "Row 2, column " + column + ", empty", exact: true }).click();
  }
  await expect(page.getByText("Player 1 wins!")).toBeVisible();
});
