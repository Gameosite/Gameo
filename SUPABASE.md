# Set up Supabase for GameO

## 1. Connect GameO to Supabase

Create a project in the [Supabase dashboard](https://supabase.com/dashboard). Copy its **Project URL** from **Connect** and its **Publishable key** from **Settings → API Keys**. Paste them into [config.js](config.js):

```js
window.GAMEO_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
  supabasePublishableKey: "sb_publishable_YOUR_KEY",
};
```

`config.js` is public on GitHub Pages. Use the publishable key there and keep your Supabase secret key, Google client secret, and SMTP credentials in their respective dashboards. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## 2. Set up cloud saves and online rooms

In your Supabase project, open **SQL Editor → New query**.

1. For a **new project**, paste the contents of [setup.sql](setup.sql) and click **Run**.
2. Open another query, paste [tabletop.sql](tabletop.sql), and click **Run**.

If you’ve already set up GameO’s database, run only the latest `tabletop.sql`.

## 3. Enable emailed sign-in codes

In **Authentication**, enable the **Email** provider and allow new users to sign up. Open **Email Templates → Magic Link** and replace the body with this HTML.

```html
<h2>Your GameO sign-in code</h2>
<p>Enter this one-time code in GameO: <strong>{{ .Token }}</strong></p>
```

Save the template. For players outside your Supabase project team, configure **custom SMTP** so Supabase can deliver their codes. [Email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## 4. Enable Google sign-in

1. In Supabase **Authentication → URL Configuration**, set **Site URL** and add a **Redirect URL** using your full GitHub Pages address, such as `https://YOUR-USERNAME.github.io/GameO/`. Match the repository name and trailing slash.
2. In Supabase’s **Google provider** settings, copy the **Callback URL**.
3. In Google Cloud, create an OAuth client of type **Web application**. Set **Authorized JavaScript origins** to `https://YOUR-USERNAME.github.io` and paste the **Supabase Callback URL** under **Authorized redirect URIs**.
4. Paste Google’s **Client ID** and **Client Secret** into the Supabase Google provider settings, then enable the provider and save. [Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

## 5. Deploy and test

Push the updated `config.js` to GitHub so Pages redeploys. Once it’s live, open **Menu → Account Settings** to test both sign-in methods. To check multiplayer, sign in with a second account in a separate browser profile and join a room by code.
