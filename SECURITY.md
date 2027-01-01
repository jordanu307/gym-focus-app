# Keeping Spotter safe

## Found a problem?

Email joogiekaboogie@gmail.com and please don't post it publicly first. Say what you did and what happened. Don't open or change other people's data to prove it.

## How it's protected

- **Database rules decide everything.** The key inside the app is public on purpose. What it can reach is limited by the rules in `supabase/migrations`. `tests/database/rules.mjs` pretends to be a stranger, a friend and someone who is blocked, and tries to break each rule.
- **No passwords.** Sign-in is Google only. Spotter never sees a password.
- **Less data.** Notes, heart rate, check-ins, birthday and body measurements never leave the phone. `src/lib/clean.js` lists what goes online; anything not on the list stays.
- **Backups are private.** Routines and settings are saved in a row only you can read. The app never puts your birthday, measurements, notes or heart rate in it.
- **Bad words are stopped** by the database in comments, names and usernames. To add one, run `insert into private.bad_words values (md5('word'), false);` in the Supabase SQL editor.
- **Nothing from friends is trusted.** Their workouts are rebuilt field by field, and profile pictures have to be real pictures.
- **The browser enforces a list** of places the app may talk to (`vite.config.js`): Spotter's own site, its Supabase project, and YouTube's privacy player.
- **Few packages,** each checked, locked to an exact version, and not allowed to run setup scripts when the site is built.

## Before changing the database

1. Write a new file in `supabase/migrations`.
2. Add to `tests/database/rules.mjs` and run it.
3. Only then apply it to the real project.

## Once a month (10 minutes)

- Supabase: read new rows in the `reports` table, and open Advisors > Security.
- GitHub: look at the Security tab and the Dependabot pull request.
- Download a backup: Supabase's free plan doesn't make them.

## If something goes wrong

1. **Stop the leak.** Supabase > Project Settings > pause the project. The app keeps working on phones without accounts.
2. **Lock the doors.** Change the Google and GitHub passwords, sign out other devices, and roll the Supabase keys.
3. **Tell an adult,** then find out what was seen and by whom.
4. **Tell the people affected,** quickly and honestly. New York has a law about this (the SHIELD Act), so ask a grown-up or a lawyer to help with the notice.
