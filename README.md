# Geno's Gym

Plan workouts, log your weights and keep your gym streak going.

- **App:** `index.html` (one page, no build step). Hosted with GitHub Pages.
- **Accounts and saved data:** the same Supabase project as Geno's Library, so you sign in with the same account.
  `config.js` holds the project URL and the publishable key, which are meant to be public. Row-level security keeps each person's data private.
- **Database setup:** paste `supabase/setup.sql` into Supabase → SQL Editor and run it once. All tables start with `gym_`, so they don't touch the library's tables.
- **Works with bad gym signal:** everything saves on your phone first and syncs to Supabase when you're back online. `sw.js` lets the page open offline.
- **iPhone widget:** Settings → iPhone widget → Copy Scripting widget. The widget source is `widget/genos-gym-scripting.tsx`; the app fills in each person's private widget code.
- **Try it without an account:** add `?demo` to the address. Demo data stays in that browser only.
