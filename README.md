# MyExpense
Track smart. Spend better.

Based on the seven-page expense tracker specification supplied on 25 December 2026. Uses the supplied unmodified logo and INR formatting. The interface is in English, retaining the requested “Daily Kharcha” page name.

## Run the working demo
Extract the ZIP, keep all files in the same folder, and open **index.html** in a browser. Select **Explore a demo dashboard**. For more reliable browser storage and live configuration, serve from localhost:
```sh
python -m http.server 8000
```
Open http://localhost:8000 in Chrome. Demo data is synthetic and stored locally; do not use real financial data in demo mode.

## File-by-file guide
- index.html — page shell, header, footer and script imports.
- styles.css — responsive visual design and logo-based theme.
- logo.webp — original supplied logo.
- config.js — public Supabase project URL, publishable/anon key, contact email, demo switch.
- utils.js — date periods, currency formatting, grouping, CSV and helper functions.
- data.js — expense/budget/category CRUD, local demo data, RLS-protected Supabase queries.
- auth.js — signup, verification redirect, login, password recovery, logout and self-deletion.
- pages.js — landing, login/signup, overview, Daily Kharcha, transactions, profile views.
- charts.js — top products, share donut, line chart and six-month comparison.
- admin.js — admin dashboard, search, block/unblock and CSV.
- app.js — navigation, form and filter event handling, modals, terms, privacy and FAQ.
- schema.sql — PostgreSQL schema, policies, role-checked functions, login metrics.
- vercel.json — Vercel static deployment rewrite for /admin and basic security headers.
- tests.js — standalone Node calculation and demo CRUD tests.

## Cloud setup status
- Dedicated MyExpense project provisioned on the Supabase Free Plan in Mumbai, India.
- schema.sql already applied to this project. Do not run it again there; it is provided for a fresh database.
- PostgreSQL RLS protects expenses, budgets, categories and profile data. Privileged functions are in a non-exposed schema; RPC wrappers are SECURITY INVOKER.
- config.js is connected using a public publishable key. No secret or service-role key is included.
- SQL tests passed for owner isolation, cross-user insert denial, non-admin RPC rejection, login-event uniqueness, admin metrics and blocked access; the synthetic test transaction was rolled back.
- The login-events table intentionally has no direct-access policy, so ordinary users cannot read login logs.

## Before real-user launch
1. Run the local web server as above. Configure Supabase Authentication URL Configuration with the final exact HTTPS redirect URL and localhost test URL.
2. Confirm email/password auth and email confirmation are enabled; set minimum password length to 8 and configure rate limits. Default email delivery is limited to authorized team addresses; configure custom SMTP for public users. Do not disable email verification to work around this.
3. Sign up with the intended admin's email and verify it. Only then promote that account explicitly using the trusted SQL editor. No default admin password or account exists.
4. Add a verified support email to config.js. When ready for launch, set demoEnabled false.
5. Deploy on HTTPS, optionally Vercel with the included rewrite for /admin. The previous hosting attempt failed due to a repository SSL certificate error; live deployment and browser authentication have not been verified.
6. Review draft terms/privacy and DPDP requirements before a public launch. Test real account confirmation, reset, login, admin access and logout from two accounts.

The interface deliberately uses modular HTML/CSS/JavaScript plus Supabase SQL for readable separate files instead of the PDF's suggested TypeScript/Next.js stack. The cloud schema is configured; real email flows, account setup and live hosting remain pending.

## Tests
`node tests.js` — checks calculations and demo create/edit/delete, budget, filters and category logic. Before production: verify signup email, reset, duplicate-email behavior and rate limits; test two distinct accounts and database RLS including blocked status, unauthorized access to admin RPCs, admin metrics and account deletion; verify mobile and desktop. Review production security settings and data retention. 

Reference: Supabase JavaScript CDN installation — https://supabase.com/docs/reference/javascript/installing

## GitHub Pages email confirmation update
Login, signup and password reset now have an accessible Show/Hide password control. For this specific deployment, set Supabase Authentication → URL Configuration → Site URL to `https://rahulkashyapjha.github.io/myexpense/`. Add both exact allowed Redirect URLs:
- `https://rahulkashyapjha.github.io/myexpense/` (password recovery and legacy links)
- `https://rahulkashyapjha.github.io/myexpense/?auth=confirm` (new signup confirmations)

Use the standard confirmation email template with the `{{ .ConfirmationURL }}` link. New successful signup callbacks are validated using the SDK, the temporary session is signed out locally, and users land at `#login`; invalid/expired links display a clear error. Password recovery is separate. Upload updated auth.js, app.js, pages.js, and styles.css to the existing repository. Test with a fresh confirmation email after settings are saved and the site redeployed. Old emails may retain the previous incorrect redirect.
