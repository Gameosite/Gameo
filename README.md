# GameO

GameO is a static website for GitHub Pages. Its sidebar has Online Games, Solo Games, Board Games and Account Settings. The account name at the bottom is a display only.

- **Online Games** has two-player Tic-Tac-Toe with private room codes. Both players sign in. Use the same code to return to a room.
- **Solo Games** has Memory Match.
- **Board Games** has same-device Four in a Row.
- **Chess**, **Reversi**, and **English Draughts** are two-player games in Board Games. Play on one device and resume saved matches. Chess runs offline using the bundled [chess.js](https://github.com/jhlywa/chess.js) engine. See `chess-license.txt` for its license.
- **Lights Out**, **Sliding Tiles**, **Codebreaker**, **Minefield**, and **Mini Sudoku** are available in Solo Games.
- **Nim**, **Dice Sprint**, **Dots and Boxes**, and **Five in a Row** are available in both Board Games and Online Games.
- **Card Switch** is a colour-matching card game for two to four players sharing one device. Choose the seat count and names before dealing. Players reveal their own hand after each pass.
- **Knight’s Tour**, **Peg Solitaire**, **Word Scramble**, **Higher or Lower**, **Pattern Recall**, and **Maze Runner** are solo games.
- **Three Stones** and **Breakthrough** are same-device games. **Isolation** and **Last Stone Loses** also support online rooms.
- **Market Mile** and **Prism Relay** are available in both Online Games and Board Games. Market Mile is a two-player property and dice game. In new Prism Relay matches, players reveal mystery tiles, collect four sigils, and play a tactic card against the Sentinel at the central beacon.

Guest progress stays in the browser. Signed-in progress is stored separately and syncs with Supabase. Online games save each move to the room.

## Set up Supabase

1. Open `config.js` and fill in `supabaseUrl` with your Supabase Project URL and `supabasePublishableKey` with your publishable key. A legacy `anon` key also works. This file is public on GitHub Pages. Keep service-role keys, secret keys, Google client secrets and SMTP credentials in their respective dashboards.
2. In Supabase **SQL Editor**, run `setup.sql` once, followed by `tabletop.sql`. For an existing GameO project, re-run only the current `tabletop.sql` to register the latest game library, enable cloud saves, and add rooms for the new tabletop games. Same-device play is available before the migration.
3. In Supabase **Authentication → Email Templates**, edit **Magic Link** and use this body to send a code.

   ```html
   <h2>Your GameO sign-in code</h2>
   <p>Enter this one-time code in GameO: <strong>{{ .Token }}</strong></p>
   ```

   Enable the Email provider and new sign-ups. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for players outside your Supabase project team.
4. Configure the [Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). In Google Cloud, create a Web application OAuth client. Enter your GitHub Pages origin (for example, `https://YOUR-USERNAME.github.io`) under Authorized JavaScript origins. Paste the Supabase callback URL shown in the Google provider settings into Google's Authorized redirect URIs. Enter the Google client ID and secret in the Supabase Google provider settings.
5. In Supabase **Authentication → URL Configuration**, set **Site URL** and add a **Redirect URL** matching your complete GitHub Pages URL, including the repository path and trailing slash, for example `https://YOUR-USERNAME.github.io/GameO/`. If using a local server for sign-in testing, also allow its exact URL.

## Publish on GitHub Pages

1. Put the GameO project at the root of your GitHub repository, including the hidden `.github` folder. Add your public Supabase settings to `config.js` if you want sign-in or online play.
2. In **Settings → Pages → Source**, choose **GitHub Actions**. The included workflow runs Playwright and publishes the tested files on pushes to the default branch. To publish the current default branch, select **Actions → Test and deploy GameO → Run workflow**. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. Get the published URL from the workflow’s deploy job. Use this URL in Supabase and test sign-in, cross-device saves and online matches with two separate accounts.

For local guest play, open `index.html` in a browser. Run `npm run build` to package the static site into `dist/`. The publisher only includes the browser assets and the chess engine license.

## Browser tests

Run `npm ci`, `npx playwright install chromium`, then `npm test` from the GameO folder. The suite serves the same static package GitHub Pages receives. Sign-in, cloud-save and online-room browser tests use a mocked Supabase client and require no credentials.
