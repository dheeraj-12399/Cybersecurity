# Cybersecurity learning and exam platform

## 1. Supabase
1. Create a project at supabase.com.
2. In SQL Editor, run `supabase/schema.sql`, then `supabase/seed.sql` (once each).
3. Authentication > Providers: keep Email on, with email confirmation.
4. Copy the project URL and the **anon public** key. Never use the service_role key.

## 2. Run locally
Put the URL and anon key in `public/config.js`, then run `python3 -m http.server 3000 -d public`
and open http://localhost:3000. Do not commit your edited config.js.

## 3. GitHub
Create a **private** repository (seed.sql holds the answers), then:
`git init && git add . && git commit -m "Initial platform" && git branch -M main && git remote add origin YOUR_REPO_URL && git push -u origin main`

## 4. Vercel
Import the repository, keep the framework as "Other", add SUPABASE_URL and SUPABASE_ANON_KEY as environment variables, and deploy.
Then in Supabase > Authentication > URL Configuration, set the Site URL to your Vercel address and add it (and http://localhost:3000) to Redirect URLs.

## 5. Test before trusting it
- Register, confirm, sign in, sign out, reset password.
- Tick a topic, sign in on another device, check it appears.
- Take an exam; let one time out; refresh during one.
- With a second account, confirm you cannot see the first account's history.
- In browser dev tools, confirm the start_exam response has no answers.

## Your old progress
Export it from the old HTML file, then import it on the Dashboard while signed in.

## Adding questions
Supabase > Table Editor > questions. options and answer are JSON arrays of text, for example ["A","B"] and ["A"].

## Not built yet
Admin panel, lesson/topic/project tables (content stays in the page; ticks sync as JSON), coding practicals, streaks, video background.
