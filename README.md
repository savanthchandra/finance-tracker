# Finance tracker

Budgets, expenses, stocks and SIPs, with a private account for each person.
Plain HTML, CSS and JavaScript, with Supabase for login and data.

## Try it now
Open `index.html` in a browser. Until you add Supabase details it runs in demo mode with sample data, saved only in that browser.

## Go live

**1. Create the database.** Make a project at supabase.com. Open **SQL Editor**, paste in all of `schema.sql` and press **Run** once.

**2. Decide about confirmation emails.** Supabase's built-in email only reaches members of your own Supabase team, at 2 messages an hour. So for friends, choose one:
- Small trusted group: in the Authentication settings for the Email provider, turn off **Confirm email**. Sign-up works at once, but nobody proves they own the address, and "Forgot password" emails won't reach your friends.
- Proper setup: add a custom SMTP email service in the Authentication settings. Confirmation and reset emails then reach everyone.

**3. Connect the site.** Copy your project URL and **publishable** key (`sb_publishable_...`) from the project's API settings into `config.js`. Never use a secret key (`sb_secret_...` or `service_role`) there: it skips every privacy rule.

**4. Put the code on GitHub.** Create a repository and upload everything in this folder, with `index.html` at the top level.

**5. Publish.** At vercel.com, import that repository, choose **Other** as the framework, leave the build settings empty and deploy.

**6. Tell Supabase your address.** In the Authentication URL settings, set **Site URL** to your Vercel link and add it to the redirect URLs, including the final `/`. Email links need this.

**7. Check privacy yourself.** Create two accounts, add an expense in one, and confirm the other can't see it.

## Good to know
- As the Supabase project owner, you can see everyone's data in its dashboard. Tell people before you invite them.
- Anyone with the link can create an account. Once your group has joined, you can turn off new sign-ups in the Authentication settings.
- Supabase pauses free projects after about 7 days of low activity. Resume it from the dashboard; the data comes back.
- Prices and NAVs are typed in by hand. Sales, dividends, brokerage and tax are not tracked.

## Files
| File | What it does |
|---|---|
| `index.html`, `styles.css` | Page structure and look |
| `app.js` | Screens, forms and sign-in |
| `calc.js` | Budget, gain/loss and XIRR maths |
| `store.js` | Saves to Supabase, or to the browser in demo mode |
| `config.js` | Your Supabase details |
| `schema.sql` | Tables and privacy rules |
| `test.js` | Checks the maths: `node test.js` |
| `vercel.json` | Security settings for the live site |
