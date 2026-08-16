# Garage

A premium, local-first car maintenance companion. Dark-first automotive design: a warm-black world where the amber reads as emitted light. Everything lives on the phone, and optionally syncs to an account you can share a car from.

Track services, set reminders by distance or time, report and resolve issues, keep notes, log mileage on a rolling odometer, and read the whole car's story on one living timeline.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android) or the Camera app (iOS). The garage starts empty, and the first car is the one you add.

## Optional: accounts and sync

Garage works completely without a backend, and that is the default. Add Supabase credentials and it also gets accounts, sync across every phone you sign in on, and sharing a car with other people.

```bash
cp .env.example .env      # then fill in your project URL and anon key
npx expo start --clear    # restart: env values are read when the bundler starts
```

**`.env` is not in the repository**, so a fresh clone has no backend and shows no
sign in screen. That is not a bug, it is the local-only default. Two things trip
people up:

- `EXPO_PUBLIC_` values are inlined when the bundler starts. A Metro that was
  already running when you wrote `.env` keeps serving the old build, so restart
  it and reload the app in Expo Go.
- On startup the app logs which mode it is in, `backend configured` or
  `no backend`. If you cannot find the sign in screen, read that line first.

Setup, the migrations, and the access model are in [SUPABASE.md](SUPABASE.md).

### Builds do not read your .env

`.env` is gitignored, and EAS Build uploads your project the same way git sees
it, so the file never reaches the builder. A build made that way is not broken:
it is the local-only app, with no sign in screen and no sync, and it installs
looking perfectly fine. The credentials therefore live as EAS environment
variables instead, and each profile in `eas.json` names the environment it
pulls from.

```bash
eas env:list production                          # what a production build will get
eas env:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value ... \
  --visibility plaintext --environment production
```

`app.config.js` refuses to build on EAS when either value is missing, so that
mistake fails at the start of the build rather than in the store. Building the
local-only app deliberately is still possible with `GARAGE_ALLOW_NO_BACKEND=1`.

Local-first survives the change. SQLite stays the source of truth and every screen still reads from it, so the app works with no signal and reconciles later. What changes:

| | No credentials | With credentials |
|---|---|---|
| Sign in | none, straight into the garage | email and password |
| Your cars | this phone only | every phone you sign in on |
| Sharing | not available | invite by email as editor or viewer |
| Photos | on this phone | on this phone, still not synced |

Sharing a car gives the other person their own view of it. The **owner** can share the car and delete it, an **editor** can log services, issues and mileage, and a **viewer** reads. Invite somebody who has no account yet and the invitation waits for them to make one.

A shared car turns up in their garage marked as shared, and from then on every service, issue, note and mileage reading logged on it says who added it. Attribution is stamped by the server from the account that wrote the row and cannot be edited afterwards, so correcting somebody else's record does not make it yours. It appears only on cars more than one person can see: a garage of one looks exactly as it always did.

Useful checks:

```bash
npx tsc --noEmit                     # strict typecheck
npx expo export --platform android   # full bundle verification
```

## What's inside

| Screen | The experience |
|---|---|
| Garage | Hero car cards (photo, studio render, or the drawn silhouette), expanding-card transition into the dashboard |
| Dashboard | Instrument cluster: rolling odometer with haptic settle, 240 degree health gauge with redline and spring needle, next-due strip, radial quick-action FAB |
| Timeline | Every service, issue, note, and mileage update on one odometer-tape rail drawn by a single Skia canvas that grows as you scroll |
| Service | Reminders escalating like one bulb brightening (dim amber, amber, redline), grouped history, receipt photos, phosphor reward pulse when an overdue item clears |
| Issues | Severity picked on a draggable dial with haptic detents; resolve an issue by linking or logging the service that fixed it |
| Notes | Searchable, pinnable, spring-reordering |
| Stats | One oversized spend numeral, spring-grown Skia bar chart, honest category rows |
| Settings | Language (English, Arabic, or follow the phone), theme (dark-first, light "spec sheet" mode), km/mi, currency, JSON and PDF export, optional studio car imagery key, account and sync status |
| Sharing | Per car: who can see it, their role, pending invitations. Only when a backend is configured |

### English and Arabic

Both languages ship, and Arabic mirrors the whole interface. Switching is instant: direction is a Yoga `direction` style on the root view rather than `I18nManager.forceRTL`, so there is no restart, and the two can be flipped back and forth while you are looking at a screen.

Arabic sets in Cairo and IBM Plex Sans Arabic on taller line boxes, with the mono label role losing its tracking and uppercase because Arabic is cursive. Numerals stay Western in both languages, which is what Egypt and the Gulf write in app interfaces and what keeps the odometer's per-digit strips intact. Counted strings carry all six Arabic plural forms, not an English one/other pair.

Every string lives in `src/i18n/strings/`, and the Arabic half of each namespace is typed off the English half, so a missing key or a misnamed placeholder fails `tsc` rather than shipping.

### Export

JSON for a full backup, PDF for something you can read. The PDF is the whole garage as a printed spec sheet: a cover, then per car a details block, service history totalled, reminders with their live state, issues, notes, the mileage log, and spend grouped by service. It follows the interface language, including direction. Receipt photos are not included: they are local file paths, and iOS renders print HTML in a WKWebView that will not load them.

### Studio car imagery (optional)

Add an [imagin.studio](https://www.imagin.studio) customer key in Settings and the Add car sheet can fetch a cinematic render from make, model, and year. The image downloads into the app's documents so the garage stays offline-first. Without a key, Garage draws its own car silhouette.

## Architecture

```
src/
  app/                      expo-router routes
    _layout.tsx             fonts, hydration gate, portal + sheet hosts
    garage.tsx              car switcher
    settings.tsx
    sign-in.tsx             only reachable when a backend is configured
    car/[id]/               per-car stack
      (tabs)/               dashboard, timeline, maintenance, issues, notes, stats
      service/[serviceId]   service detail (spec-sheet layout)
      issue/[issueId]       issue detail + resolve flow
      members.tsx           who this car is shared with
  theme/                    tokens (single source of all color/type/space/motion/direction), haptics, reduce-motion policy
  i18n/                     the dictionary (one namespace per file, English and Arabic), t(), CLDR plurals
  db/                       SQLite: WAL, user_version migrations, DAOs, sync outbox, mirrored members
  stores/                   Zustand: hydrate once behind the splash, write-through mutations
  sync/                     the engine (push, pull, reconcile), wire mapping, sharing calls
  lib/                      derived logic: reminder urgency, health score, timeline merge, stats, formatting, attribution
supabase/
  migrations/               Postgres schema, row level security, sharing functions
  components/
    ui/                     primitives: AppText, Card, Button, Pill, bespoke Icon set, Portal, Skeleton, EmptyState
    signature/              the hero moments: Odometer, HealthGauge, RadialFab, TimelineRail, SeverityDial, SpendChart, RewardPulse, ExpandingHero
    sheets/                 gesture-driven create/edit sheets + SheetHost
```

Data flow: SQLite is the source of truth. Stores hydrate once at startup (the splash screen holds until fonts and data are ready), then every mutation writes through the DAO and mirrors in memory. Components never touch the database, and never wait on the network.

Sync sits behind that rather than in front of it. Every local change is queued in an outbox as it is written; the engine pushes the queue, pulls what changed elsewhere, writes it to SQLite, and asks the stores to re-read. A change made on a plane is indistinguishable from one made on wifi, except for when it lands.

Design system: [DESIGN.md](DESIGN.md) documents every token, the motion policy (springs only for what you touch, every animation has a reduce-motion fallback), the icon grammar, and the locked implementation approach for each signature moment. Nothing outside `src/theme` hardcodes a color, size, or spring.

## Stack

Expo SDK 54 · TypeScript strict · expo-router v6 · Reanimated 4 (UI-thread worklets) · @shopify/react-native-skia · @shopify/flash-list v2 · @gorhom/bottom-sheet v5 · Zustand · expo-sqlite · expo-print · date-fns · @supabase/supabase-js (optional). Runs in Expo Go: no custom native code.

The RTL layout depends on the new architecture: the `direction` style is parsed in the shared Fabric renderer, so it behaves the same on both platforms. On the old architecture it was iOS only.

SDK 54 is pinned deliberately. Expo Go supports exactly one SDK at a time, so do not bump it without confirming the Expo Go install moved too.
