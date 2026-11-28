# GirlsConnect (Team TSH, HerHacks 2026)

A safe social space for verified girls aged 13 to 18 to find friends, squads and real volunteer opportunities.
No server and no localhost: open `index.html` and it runs in the browser.

## Setup (2 minutes)
1. Get a free Gemini key at https://aistudio.google.com/apikey (it starts with `AQ.`, that's normal).
2. Open this folder in VS Code and open `config.js`.
3. Replace `paste-your-key-here` with your key, keeping the quotes. Save.
4. Open `index.html` in Chrome (right-click it in File Explorer, Open with, Chrome).
5. Check it worked: Settings (bottom left) should say "Gemini key (connected)".

Demo logins (password `bloom123`): student `maya@students.riverside.example`, parent `priya.patel@example.com`, moderator `mod@girlsconnect.example`.

## What uses Gemini
- **Opportunities:** Gemini with Google Search finds real listings. A listing only shows if its website came back in a real search result.
- **Parent ID check:** Gemini reads the licence or passport; the browser reads the barcode; the app compares them, checks age, expiry and name.
- **Safety:** every post, comment and photo goes through 4 steps (banned-image fingerprints, word list plus Gemini text check, Gemini image check, image plus caption together).
- **Translate** on every post.

Without a key, the word filter still blocks bad words, and photos wait for a moderator.

## Files
```
index.html   open this
config.js    your Gemini key goes here (don't share it)
css/         styles (pixel theme)
js/          app code: api.js (Gemini + checks), auth.js (sign-up, parent ID), app.js (student), parent.js, mod.js, schools.js
assets/      logo, banner, photos, videos
```

## AI tools used
Claude helped write the code. Google Gemini powers features inside the app.

## Put it on GitHub and make it live (free)
1. Install GitHub Desktop, then File > Add local repository > choose this folder (create a repository if asked).
2. Check `config.js` is NOT in the list of changes (it's in `.gitignore`). Commit, then Publish repository.
3. On github.com, open the repo > Settings > Pages > Branch: `main`, folder `/ (root)` > Save.
4. After about a minute your site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.
5. On the live site, Gemini features need a key: Settings (bottom left) > Gemini key. It's saved only in that browser.

See `ETHICS.md` for safety, privacy and known limits.
