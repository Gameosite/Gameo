const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "", supabasePublishableKey: "" };',
  }));
});

test("opens Prism Relay from both libraries and preserves the Back destination", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("link", { name: "Board Games", exact: true }).click();
  await page.getByRole("link", { name: /Prism Relay/ }).click();
  await expect(page.getByRole("heading", { name: "Prism Relay" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Prism Relay trail map" })).toBeVisible();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Board Games" })).toBeVisible();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("link", { name: "Online Games", exact: true }).click();
  await page.getByRole("link", { name: /Prism Relay/ }).click();
  await expect(page.getByRole("link", { name: "Sign in to play online" })).toBeVisible();
});

test("reveals a guardian, resolves a tactic card, and restores the saved turn", async ({ page }) => {
  await page.goto("/#board/prism-relay");
  await expect(page.getByRole("button", { name: /Trail stop 13,/ })).toBeDisabled();
  await page.evaluate(() => {
    const values = [0.99, 0, 0];
    Math.random = () => values.shift() ?? 0;
  });
  await page.getByRole("button", { name: /Trail stop 2,/ }).click();
  await expect(page.getByText(/encountered a trail guardian/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Trail stop 3,/ })).toBeDisabled();
  await page.getByRole("button", { name: "Play tactic 2, strength 5" }).click();
  await expect(page.getByText(/scored 5 against 1/)).toBeVisible();
  await expect(page.getByText(/Player 2, choose a trail/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Player 2, choose a trail/)).toBeVisible();
  await expect(page.getByText(/scored 5 against 1/)).toBeVisible();
});

test("wins the beacon showdown with a charged tactic", async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.99;
    const key = "gameo:progress:guest";
    if (localStorage.getItem(key)) return;
    const state = {
      rules: "expedition", positions: [7, 24], scores: [4, 0],
      sigils: [["Ember", "Tide", "Gale", "Stone"], []], hands: [[8, 5], [3, 5]],
      charge: [2, 0], turn: 0, phase: "move", remaining: 8,
    };
    localStorage.setItem(key, JSON.stringify({ prism: { state } }));
  });
  await page.goto("/#board/prism-relay");
  await page.getByRole("button", { name: /Trail stop 13, Central beacon/ }).click();
  await expect(page.getByText(/challenge the Sentinel/).first()).toBeVisible();
  await page.getByRole("button", { name: "Play tactic 1, strength 8" }).click();
  await expect(page.getByText("Player 1 wins!")).toBeVisible();
  await expect(page.getByText(/scored 10 against 9/)).toBeVisible();
});

test("draws from the shared tile supply and uses the reserve tactic on a tie", async ({ page }) => {
  await page.goto("/#board/prism-relay");
  await expect(page.getByText("12 tiles left in the shared supply")).toBeVisible();
  await page.evaluate(() => {
    const values = [0.99, 0.75, 0, 0, 0];
    Math.random = () => values.shift() ?? 0;
  });
  await page.getByRole("button", { name: /Trail stop 2,/ }).click();
  await expect(page.getByText("11 tiles left in the shared supply")).toBeVisible();
  await page.getByRole("button", { name: "Play tactic 2, strength 5" }).click();
  await expect(page.getByText(/Both tactics scored 5/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Play tactic 2, strength 1" })).toBeDisabled();
  await page.getByRole("button", { name: "Play tactic 1, strength 3" }).click();
  await expect(page.getByText(/scored 3 against 1/)).toBeVisible();
  await expect(page.getByText(/Player 2, choose a trail/)).toBeVisible();
});

test("creates an online room, observes a guest joining, and submits a versioned move", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: 'window.GAMEO_CONFIG = { supabaseUrl: "https://gameo-test.supabase.co", supabasePublishableKey: "test" };',
  }));
  const requests = [];
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm", route => route.fulfill({
    contentType: "text/javascript",
    headers: { "access-control-allow-origin": "*" },
    body: [
      'const result = data => ({ data, error: null });',
      'const user = { id: "host", email: "host@example.test" };',
      'const state = { rules: "expedition", positions: [0,24], scores: [0,0], sigils: [[],[]], hands: [[3,5],[3,5]], charge: [0,0], turn: 0, phase: "move", remaining: 48 };',
      'const room = { code: "abc123456789", host: "host", guest: null, version: 0, state };',
      'export function createClient() { return {',
      '  auth: { getSession: async () => result({ session: { user } }), onAuthStateChange() {} },',
      '  from: table => ({ select: () => ({ eq: () => table === "gameo_progress" ? Promise.resolve(result([])) : { single: async () => result({ ...room, guest: "guest", version: 1 }) } }) }),',
      '  rpc: async (name, payload) => {',
      '    await fetch("/__rpc", { method: "POST", body: JSON.stringify({ name, payload }) });',
      '    if (name === "gameo_tabletop_create") return result(room);',
      '    return result({ ...room, guest: "guest", version: 2, state: { ...state, positions: [1,24], turn: 1, remaining: 47 } });',
      '  },',
      '}; }',
    ].join("\n"),
  }));
  await page.route("**/__rpc", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.goto("/#online/prism-relay");
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(page.getByText("abc123456789")).toBeVisible();
  await expect(page.getByText("You are Player 1")).toBeVisible();
  await page.getByRole("button", { name: /Trail stop 2,/ }).click();
  await expect(page.getByText(/Player 2, choose a trail/)).toBeVisible();
  expect(requests).toEqual([
    { name: "gameo_tabletop_create", payload: { game_kind: "prism" } },
    { name: "gameo_tabletop_move", payload: { room_code: "abc123456789", action: "1", expected_version: 1 } },
  ]);
});
