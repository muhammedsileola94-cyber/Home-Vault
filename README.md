# HOMEVAULT

**Every Collection. Every Record. Accounted For.**

A family record book for cash and food items collected from the shop.
Built with Next.js, TypeScript, Tailwind CSS and Supabase, ready for Vercel.

## Put it online

You need free accounts at [supabase.com](https://supabase.com), [github.com](https://github.com) and [vercel.com](https://vercel.com).
Do the steps in order.

### 1. Create the database

1. In Supabase, create a **new project** just for HOMEVAULT. Do not reuse a project that has other data.
2. Open **SQL Editor > New query**. Paste everything from `supabase/migrations/20261223000000_homevault.sql` and press **Run**. Then do the same with `20261223010000_items_bought.sql` then `20261223020000_prices_and_payments.sql` and `20261223030000_cash_in_balance.sql` from the same folder. Run each file once, in that order.
3. Open **Authentication > Sign In / Providers** and turn **off** "Allow new users to sign up". Only the administrator should create logins.

### 2. Create the administrator account

1. Open **Authentication > Users > Add user > Create new user**. Enter the parent's email and a password of at least 8 characters, and tick **Auto Confirm User**.
2. Open the SQL Editor again and paste `supabase/create_admin.sql`. Change the email and the name near the top, then press **Run**. The result should show that person with the role `admin`.

To add a second administrator later, use **Family Members** inside the app.

### 3. Put the code on GitHub

Create a new **private** repository and upload the contents of this folder. `package.json` must be at the top level.
Do not upload `node_modules` or any `.env.local` file.

### 4. Deploy on Vercel

1. Choose **Add New > Project** and import the repository. Vercel recognises Next.js by itself.
2. Before deploying, add these **Environment Variables**:

| Name | Where to find it in Supabase | Private? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings > Data API (`https://….supabase.co`) | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings > API Keys, publishable key | No |
| `SUPABASE_SECRET_KEY` | Project Settings > API Keys, secret key | **Yes. Never share it.** |

3. Press **Deploy**. If you see "Connect HOMEVAULT to Supabase", a variable is missing. Add it, then **redeploy**.

### 5. Connect the web address

In Supabase, open **Authentication > URL Configuration**:

- **Site URL**: your Vercel address, such as `https://homevault-family.vercel.app`
- **Redirect URLs**: the same address followed by `/auth/callback`

### 6. Add the family

Sign in as the administrator, open **Family Members > Add family member**, and send each person their login details privately.
On a phone, "Add to Home Screen" in the browser menu makes HOMEVAULT open like an app.

### 7. Check it before relying on it

- Sign in as a family member on a phone and record ₦100 and one food item.
- Sign in as the administrator on another device. Both records should be there.
- As the administrator, void the two test records.
- Try "Forgot your password?" with the administrator's email.

## Forgotten passwords

- **Family member:** the administrator sets a new one under Family Members > Password. No email is needed.
- **Administrator:** use "Forgot your password?". Supabase's built-in email only delivers to people in your Supabase organisation and allows few emails an hour. To send to anyone, set up **custom SMTP** in Supabase's Authentication settings.

The standard link must be opened in the browser that asked for it. To make it work on any device, edit the **Reset Password** template in Supabase (Authentication > Emails) so its link is:

```html
<a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>
```

## Run it on a computer

Needs Node.js 20.9 or newer.

```bash
cp .env.example .env.local   # then fill in the three values
npm install
npm run dev                  # open http://localhost:3000
```

For password reset emails to work locally, add `http://localhost:3000/auth/callback` to the Redirect URLs.

## How records are protected

- The database enforces the rules, not just the screens (Row Level Security plus column permissions).
- The person and the time come from the login and the database clock, so nobody can record under another name or change the date.
- Nobody can delete a record or edit it directly. Corrections, voids and restores need an administrator and a reason, and the original is saved in `audit_logs` in the same step.
- Each form has its own ID, so a double tap or a retry on a slow connection saves only one record.
- A login the administrator did not create stays inactive and sees nothing.
- The secret key is used on the server only, to create logins and set passwords.

Whoever owns the Supabase project can still change the database itself, so keep that login private.

## Additions to the original tables

- `profiles.is_active`: switches an account off while keeping its records.
- `transactions.reference`: the short ID people see, such as `HV-1A2B3C4D`.
- `audit_logs.reason`: why a change was made.
- `app_settings`: holds the shared-visibility switch.
- `purchase_items`: what collected cash was spent on. A removed item stays on the list, crossed out.
- `transactions.price` and `transactions.payment_id`: what a food record costs, and the payment that cleared a cash or food record.
- `payments`: each time an administrator confirmed that the outstanding balance was paid. No money moves through HOMEVAULT.

## Updating a site that is already online

1. In Supabase's SQL Editor, run only the migration files you have not run before, in order of their names.
2. Replace the project files with the new ones and push to GitHub. Vercel deploys by itself.

Always run the database file first. Existing records are kept.

## Completed features

- [x] Separate logins, two access levels, administrator-managed accounts
- [x] Record cash, with confirmation, and record food items, including custom units
- [x] Items bought with collected cash, with prices, checked against the amount collected
- [x] Food item prices, one outstanding balance for cash and food together, a "Mark as cleared" button for the administrator, payment history with undo
- [x] Dashboard: four totals, quick actions, recent activity, who collected what. Refreshes itself.
- [x] Transaction history with search, category, person and date filters
- [x] Correct, void and restore, with change history
- [x] Daily and monthly reports, CSV export (administrator)
- [x] Shared-visibility switch, change password, forgotten password
- [x] Phone and desktop layouts, loading, empty and error states

## Outstanding

- [ ] Your own Supabase and Vercel setup (steps 1 to 7 above)
- [ ] Custom SMTP, if password reset emails should reach people outside your Supabase organisation
- [ ] No offline mode: recording needs an internet connection

## Where things are

```
supabase/          database setup and administrator script
src/app/           pages
src/components/    forms, navigation, lists
src/lib/           actions (saving), queries (reading), permissions, dates and formats
src/proxy.ts       keeps logins fresh and sends signed-out visitors to the login page
```
