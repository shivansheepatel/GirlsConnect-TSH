# Safety, ethics and known limits (be honest with judges)

## What we do to protect girls
- **Who can join:** students 13 to 18 at a listed WRDSB/WCDSB school with a matching school email, a school ID card photo, and a parent who verified their ID and signed consent. No consent, no sign-in.
- **No private messages from strangers.** Chat only happens inside squads.
- **Every post is checked before anyone sees it.** Swear words are blocked instantly while typing; Gemini checks text, photos, video frames, and image + caption together.
- **Kind, not punishing.** Gemini suggests a kinder rewrite instead of banning.
- **Parents see safety info, not private posts.** Check-ins, events, account status.
- **Report button on every post.** Moderators see every report and every auto-flagged post.

## Privacy and consent
- Parents must tick a box agreeing that ID photos are checked by Google Gemini and deleted afterwards, before any upload.
- ID photos are never kept after a decision. The audit log stores results, reasons and only the last 4 characters of an ID number.
- **Right to delete:** students can delete their account (Settings > Delete my account). Parents can withdraw consent, which deletes their teen's account.
- All data in this prototype stays in the browser on this device. Nothing is sent anywhere except to Google Gemini for checks.

## Known loopholes in this prototype (and the real fix)
| Loophole | Why it exists | Real launch fix |
|---|---|---|
| A student could open the "parent link" herself | No email service is connected, so the link opens on the same screen | Email the link to the parent's address; the student never sees it |
| Someone could use another adult's ID | No face match | Certified ID provider with a live selfie match (e.g. Stripe Identity) |
| The school email code is shown on screen | No email service | Send the code by email |
| The Gemini key is in config.js on the laptop | No server | Move the key to a small server so nobody can see it |
| Moderator password is in config.js | No server | Real moderator accounts with 2-step login |
| Accounts live in one browser | No database | A real database with encryption |
| Word filter can miss new slang | Lists can't know everything | Gemini catches context; moderators update the list |

## AI use
Gemini is used for safety, ID reading, finding real opportunities and translation. It never makes the final call alone on IDs: anything uncertain goes to a human moderator. Claude helped write the code.
