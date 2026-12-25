# Family Orbit

A shared calendar for one family. Everybody sees what everybody else has planned, and a Telegram message lists the day every morning.

![The month view with one day open](docs/month.png)

- **Repeating events**: every few days, weeks, months or years, and shift patterns such as five days on, two off
- **Private events** that only their owner can see, for birthday surprises
- **Files** attached to events, encrypted before they are stored
- **History**: who changed what, and an archive of deleted events
- **English, German and Russian**, on phones and large screens

## Try it

**[Open the demo](https://family-orbit-beryl.vercel.app)** or start it on your computer:

```sh
npm install
npm run demo
```

Then open http://localhost:3000. In both cases, sign in as Emma, Noah, Mia or Leo with the password `demo-orbit`. Every visitor gets a calendar of their own, which is deleted after one hour. Five people can use the demo at the same time, and a place becomes free when somebody has been away for five minutes.

## Use it for your family

You need Node.js 22 or newer.

1. Copy `.env.example` to `.env.local` and enter your family in `FAMILY_MEMBERS`.
2. Give everybody a password: `npm run set-password -- emma`
3. Start the calendar: `npm run dev`

Without a database, the calendar is stored in the `data` folder. Stop the calendar before you change a password there, because the running server would overwrite the file.

### On Vercel

1. Import the repository and connect an Upstash Redis database and a private Blob store to the project.
2. Add `FAMILY_MEMBERS` and, if needed, the other variables from `.env.example`.
3. Put the Redis variables into your local `.env.local` as well and run `npm run set-password` for everybody.

A new password also signs that person out on all devices, for example after losing a phone.

### Telegram digest

Create a bot with [@BotFather](https://t.me/BotFather), add it to the family chat and set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` and a long random `CRON_SECRET`. People with a `telegramChatId` also get their private events in a personal message.

The time is set in `vercel.json`. It is in UTC, so `0 4 * * *` means 5 a.m. in Berlin in winter and 6 a.m. in summer. Choose a time that is in the morning where you live. Outside Vercel, let any scheduler call the job:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" https://calendar.example/api/cron/digest
```

Past days cannot be changed. With a digest, today is closed as well once the message is out, or from `CLOSE_TODAY_AT_HOUR` on, because nobody would notice a later change.

## How it works

| Folder | Content |
| --- | --- |
| `src/calendar` | Dates, repetition and sorting, without any dependencies |
| `src/server` | Events, sign-in, storage and the digest |
| `src/app` | Pages and API routes (Next.js) |
| `src/components` | The user interface (React) |
| `src/i18n` | Translations |

- **Saving at the same time.** Every event is a separate record with a version. Redis replaces it only if it is unchanged, so nobody overwrites the change of somebody else without noticing.
- **Repetition.** Only the rule is stored. Whether an event occurs on a day is calculated from calendar dates, so changes to summer time have no effect. An event on the 31st moves to the last day of shorter months.
- **Sign-in.** Passwords are hashed with scrypt and sessions are stored as hashes. Five wrong passwords block an address for 15 minutes. The sign-in page does not reveal who belongs to the family.
- **Files.** Every file is encrypted with its own AES-256-GCM key. The key is in the database, so the file storage alone reveals nothing.

## Limits

- One installation is for one family. Everybody may edit all events that are not private.
- Other open devices show a change after up to 15 seconds.
- Deleted events and removed files stay in the archive. There is no button that erases them for good.
- Behind your own proxy, make sure that it sets `X-Forwarded-For`. Otherwise all visitors share one limit for wrong passwords.

## Development

```sh
npm run typecheck
npm test
npm run build
```

The tests for Redis run only if `TEST_REDIS_PORT` names a local Redis and `redis-cli` is installed.

## License

[MIT](LICENSE)
