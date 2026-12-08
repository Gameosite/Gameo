const { test, expect } = require("@playwright/test");

async function mockSupabase(page, { user = null, progress = [], room = null } = {}) {
  const requests = [];
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/config.js", route => route.fulfill({
    contentType: "text/javascript",
    body: "window.GAMEO_CONFIG = { supabaseUrl: 'https://example.supabase.co', supabasePublishableKey: 'test-key' };",
  }));
  await page.route("**/__mock_rpc", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  const fixture = JSON.stringify({ user, progress, room });
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm", route => route.fulfill({
    contentType: "text/javascript",
    headers: { "access-control-allow-origin": "*" },
    body: [
      'const fixture = ' + fixture + ';',
      'const ok = data => ({ data, error: null });',
      'let user = fixture.user, room = fixture.room, listener;',
      'const session = () => user ? { user } : null;',
      'const log = (name, payload) => fetch("/__mock_rpc", { method:"POST", body:JSON.stringify({name,payload}) });',
      'export function createClient() { return {',
      ' auth: {',
      '   getSession: async () => ok({ session:session() }),',
      '   onAuthStateChange: fn => { listener = fn; },',
      '   signInWithOtp: async payload => { await log("email",payload); return ok(null); },',
      '   verifyOtp: async payload => { await log("verify",payload); if (payload.token !== "123456") return {error:{message:"Invalid code"}}; user = { id:"account", email:payload.email }; listener("SIGNED_IN",session()); return ok({user}); },',
      '   signInWithOAuth: async payload => { await log("oauth",payload); return ok(null); },',
      '   updateUser: async payload => { await log("profile",payload); user = {...user,user_metadata:payload.data}; listener("USER_UPDATED",session()); return ok({user}); },',
      '   signOut: async payload => { await log("signout",payload); user = null; listener("SIGNED_OUT",null); return ok(null); },',
      ' },',
      ' from: table => ({ select: () => ({ eq: () => table === "gameo_progress" ? Promise.resolve(ok(fixture.progress)) : { single:async () => ok(room) } }) }),',
      ' rpc: async (name,payload) => {',
      '   await log(name,payload);',
      '   if(name === "gameo_move"){ const cells = [...room.cells]; cells[payload.square] = room.turn; room = {...room,cells,turn:"X",version:room.version+1}; }',
      '   if(name === "gameo_rematch"){ room = {...room,cells:Array(9).fill(""),turn:"X",version:room.version+1}; }',
      '   return ok(room);',
      ' }',
      '}; }',
    ].join("\n"),
  }));
  return requests;
}

test("email codes handle errors, settings updates the profile, and sign-out restores guest mode", async ({ page }) => {
  const requests = await mockSupabase(page);
  await page.goto("/GameO/#settings");
  await page.getByLabel("Email address").fill("player@example.test");
  await page.getByRole("button", { name: "Send sign-in code" }).click();
  await expect(page.getByText("Enter the code sent to player@example.test.")).toBeVisible();
  await page.getByLabel("One-time code").fill("111111");
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByText("Invalid code")).toBeVisible();
  await page.getByLabel("One-time code").fill("123456");
  await page.getByRole("button", { name: "Verify code" }).click();
  await page.getByLabel("Display name").fill("Ada");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#identity")).toHaveText("Ada");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.locator("#identity")).toHaveText("Guest player");
  expect(requests.map(call => call.name)).toEqual(["email", "verify", "verify", "profile", "signout"]);
});

test("Google OAuth returns to the GitHub Pages project subdirectory", async ({ page }) => {
  const requests = await mockSupabase(page);
  await page.goto("/GameO/#settings");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toEqual({ name: "oauth", payload: { provider: "google", options: { redirectTo: new URL("/GameO/", page.url()).href } } });
});

test("signed-in progress is restored and a subsequent move is sent to the cloud", async ({ page }) => {
  const requests = await mockSupabase(page, {
    user: { id: "account", email: "player@example.test" },
    progress: [{ game: "knightwalk", state: { path: [0,7] }, changed: "2025-01-01T00:00:00.000Z" }],
  });
  await page.goto("/GameO/#solo/knights-tour");
  await expect(page.getByText(/^2 \/ 25 visited/)).toBeVisible();
  await page.getByRole("button", { name: "Row 1, column 5, unvisited" }).click();
  await expect.poll(() => requests.map(request => request.name)).toContain("gameo_save");
  expect(requests.find(request => request.name === "gameo_save").payload).toMatchObject({ game: "knightwalk", payload: { path: [0,7,4] } });
});

test("joining Tic-Tac-Toe passes the room code and rematch resets a win", async ({ page }) => {
  const requests = await mockSupabase(page, {
    user: { id: "guest", email: "player@example.test" },
    room: { code: "room123", host: "other", guest: "guest", cells: ["O","O","","X","","","","","X"], turn: "O", version: 4 },
  });
  await page.goto("/GameO/#online/tic-tac-toe");
  await page.getByLabel("Room code").fill(" ROOM123 ");
  await page.getByRole("button", { name: "Join room" }).click();
  await page.getByRole("button", { name: "Square 3, empty" }).click();
  await expect(page.getByText(/O wins!/)).toBeVisible();
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByRole("button", { name: "Square 1, empty" })).toBeDisabled();
  await expect(page.getByText(/Friend’s turn/)).toBeVisible();
  expect(requests).toEqual([
    { name: "gameo_join_room", payload: { room_code: "room123" } },
    { name: "gameo_move", payload: { room_code: "room123", square: 2, expected_version: 4 } },
    { name: "gameo_rematch", payload: { room_code: "room123" } },
  ]);
});
