# SQUISH — Clay World site (Next.js)

Two pages, one API route:

| Route | What |
|---|---|
| `/` | The show — hero video, clip wall, YouTube feed, characters, engine teaser |
| `/engine` | The engine room — live wall, pipeline, character locks, episode queue, receipts, **waitlist** |
| `POST /api/waitlist` | Receives `{name, email}` and emails it to you |

## 1. Add the video clips (one-time)

The video files are binary so they aren't in this folder yet. Copy them in:

```bash
mkdir -p public/clips
cp ../site/assets/clips/*.mp4 public/clips/
```

(You need `hero.mp4` and `clip01.mp4` … `clip14.mp4` in `public/clips/`.)

## 2. Run locally

```bash
npm install
npm run dev
# → http://localhost:3000
```

## 3. Deploy to Vercel

```bash
npm i -g vercel   # if you don't have it
vercel            # from this folder, accept defaults
vercel --prod
```

Or push this folder to a GitHub repo and import it at vercel.com — zero config needed.

## Waitlist email

`POST /api/waitlist` relays signups to **me@christarasovs.com**.

- **Default (no setup):** uses FormSubmit. The first submission triggers a one-time
  activation email to your inbox — click the link once and all future signups flow through.
- **Better deliverability (optional):** create a free [Resend](https://resend.com) account and add
  `RESEND_API_KEY` in Vercel → Project → Settings → Environment Variables. The route switches
  to Resend automatically. You can also override the destination with `WAITLIST_EMAIL`.

## Where things are configured

- Social links: `SOCIALS` object at the top of `app/page.jsx` and `app/engine/page.jsx`
- Waitlist copy & share text: `app/engine/page.jsx`
- Counter numbers (200+ / 412 / 24 / 137): the count-up effect in `app/engine/page.jsx`
- YouTube feed: uploads playlist `UUEoafA0GyqIo62K9Zx9pNHA` in `app/page.jsx`
  (shows videos once the channel has public uploads)
