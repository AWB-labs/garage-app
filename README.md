# Garage

A premium, local-only car maintenance companion. Dark-first automotive design: a warm-black world where the amber reads as emitted light. Everything lives on the phone: no account, no server, nothing to sign in to.

Track services, set reminders by distance or time, report and resolve issues, keep notes, log mileage on a rolling odometer, log every fuel-up and see what the car really burns, and read the whole car's story on one living timeline.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android) or the Camera app (iOS). The garage starts empty, and the first car is the one you add.

## Your data, and how it reaches your next phone

There is no account and no server. The garage is a SQLite database and a folder
of photos on the phone, and nothing else. Two things carry it forward.

**The phone's own backup.** Both live under the app's `Documents` directory,
which iOS includes in your iCloud backup. Set up a new iPhone from that backup
and the whole garage comes back with it, photos included. Nothing to switch on.

**A backup file.** Settings > Backup writes the entire garage, photos and all,
to a single JSON file and opens the share sheet, so "Save to Files" puts it in
iCloud Drive or anywhere else. Restoring it asks first, then replaces
everything on the phone with what is in the file. That is the half that crosses
to Android, to a phone set up fresh rather than from a backup, and out of
Apple's hands entirely.

A fresh install opens on an empty garage offering both ways in: add your first
car, or restore a backup. A backup written by the older Garage that had
accounts still restores, so there is a path off it.

Useful checks:Useful checks:

```bash
npx tsc --noEmit                     # strict typecheck
npx expo export --platform android   # full bundle verification
```

## What's inside

| Screen | The experience |
|---|---|
| Garage | Hero car cards (photo, studio render, or the drawn silhouette), expanding-card transition into the dashboard. Empty, it is the first run: the ignition hero, and the two ways to start |
| Dashboard | Instrument cluster: rolling odometer with haptic settle, 240 degree health gauge with redline and spring needle, next-due strip, the way into My car and Service, radial quick-action FAB |
| Timeline | Every service, fuel-up, issue, note, and mileage update on one odometer-tape rail drawn by a single Skia canvas that grows as you scroll |
| Fuel | Type in the receipt and Garage works out the rest: real consumption measured full tank to full tank, cost per kilometer, the month so far, consumption by month |
| Service | Opened from the dashboard. Reminders escalating like one bulb brightening (dim amber, amber, redline), grouped history, receipt photos, phosphor reward pulse when an overdue item clears |
| My car | The car and its engine, how long it has been yours in years or days, the spec, every fluid with its brand, grade, quantity and change interval, and any other rule. Each interval is a live reminder |
| Issues | Severity picked on a draggable dial with haptic detents; resolve an issue by linking or logging the service that fixed it |
| Notes | Searchable, pinnable, spring-reordering |
| Stats | One oversized spend numeral, spring-grown Skia bar chart, honest category rows |
| Settings | Language (English, Arabic, or follow the phone), theme (dark-first, light "spec sheet" mode), km/mi, currency, backup and restore, PDF export, optional studio car imagery key |

### English and Arabic

Both languages ship, and Arabic mirrors the whole interface. Switching is instant: direction is a Yoga `direction` style on the root view rather than `I18nManager.forceRTL`, so there is no restart, and the two can be flipped back and forth while you are looking at a screen.

Arabic sets in Cairo and IBM Plex Sans Arabic on taller line boxes, with the mono label role losing its tracking and uppercase because Arabic is cursive. Numerals stay Western in both languages, which is what Egypt and the Gulf write in app interfaces and what keeps the odometer's per-digit strips intact. Counted strings carry all six Arabic plural forms, not an English one/other pair.

Every string lives in `src/i18n/strings/`, and the Arabic half of each namespace is typed off the English half, so a missing key or a misnamed placeholder fails `tsc` rather than shipping.

### Backup, and the printed record

Two different files for two different jobs.

The **backup** is the one you restore from: every car, every record, every
photo, in a single JSON file. It is written a record per line through a file
handle rather than built in memory, because a few years of receipts is tens of
megabytes once the photos are encoded, and it ends with a sentinel line so a
truncated file is refused instead of silently restoring three quarters of a
garage.

The **PDF** is the one you read. The whole garage as a printed spec sheet: a
cover, then per car a details block, service history totalled, reminders with
their live state, issues, notes, the mileage log, and spend grouped by service.
It follows the interface language, including direction. Receipt photos are not
in it: iOS renders print HTML in a WKWebView that will not load local files.

### Studio car imagery (optional)

Add an [imagin.studio](https://www.imagin.studio) customer key in Settings and the Add car sheet can fetch a cinematic render from make, model, and year. The image downloads into the app's photo directory so the garage stays offline-first, and travels in a backup like any other photo. Without a key, Garage draws its own car silhouette.

## Shipping an update over the air

`expo-updates` is configured, so a change that is only JavaScript, copy, or images
can reach installed phones without a store release. Each EAS build profile listens
on the channel of the same name.

```bash
npx eas-cli update --channel preview --environment preview --message "What changed"
npx eas-cli update --channel production --environment production --message "What changed"
```

The phone checks when Garage opens, downloads in the background, and runs the new
version the next time it starts. Settings offers a restart for anyone who would
rather not wait. Undo one with `npx eas-cli update:rollback`.

**An update only reaches builds with the same `version` in `app.json`.** Anything
native (a new native package, a config plugin, an SDK bump, a permission) needs a
new `version`, a new build and a store release, in that order. Builds made before
`expo-updates` was added cannot receive updates at all.

Updates do not run in Expo Go or under `npx expo start`. To try one, install a
`preview` build.

## Architecture

```
src/
  app/                      expo-router routes
    _layout.tsx             fonts, hydration gate, portal + sheet hosts
    garage.tsx              car switcher
    settings.tsx
    car/[id]/               per-car stack
      (tabs)/               dashboard, timeline, fuel, issues, notes, stats, under a floating glass bar
      maintenance           Service, pushed from the dashboard
      my-car                My car, pushed from the dashboard
      service/[serviceId]   service detail (spec-sheet layout)
      issue/[issueId]       issue detail + resolve flow
  theme/                    tokens (single source of all color/type/space/motion/direction), haptics, reduce-motion policy
  i18n/                     the dictionary (one namespace per file, English and Arabic), t(), CLDR plurals
  db/                       SQLite: WAL, user_version migrations, DAOs, the whole-garage swap a restore uses
  stores/                   Zustand: hydrate once behind the splash, write-through mutations
  lib/                      derived logic: reminder urgency, health score, fuel consumption, fluids and rules, ownership, timeline merge, stats, formatting, photos, the backup file
  components/
    ui/                     primitives: AppText, Card, Button, Pill, bespoke Icon set, Portal, Skeleton, EmptyState
    signature/              the hero moments: Odometer, HealthGauge, FuelGauge, RadialFab, TimelineRail, SeverityDial, SpendChart, RewardPulse, ExpandingHero
    sheets/                 gesture-driven create/edit sheets + SheetHost
```

Data flow: SQLite is the source of truth. Stores hydrate once at startup (the splash screen holds until fonts and data are ready), then every mutation writes through the DAO and mirrors in memory. Components never touch the database, and no screen ever waits on a network.

Photos are stored by name rather than by path. iOS mints a new app container
directory on every reinstall and every restore, so an absolute path saved today
is a dead link tomorrow; the name outlives it, and `photoSource()` rebuilds the
path against wherever the app currently lives.

Design system: [DESIGN.md](DESIGN.md) documents every token, the motion policy (springs only for what you touch, every animation has a reduce-motion fallback), the icon grammar, and the locked implementation approach for each signature moment. Nothing outside `src/theme` hardcodes a color, size, or spring.

## Stack

Expo SDK 58 · TypeScript strict · expo-router · Reanimated 4 (UI-thread worklets) · @shopify/react-native-skia · @shopify/flash-list v2 · @gorhom/bottom-sheet v5 · Zustand · expo-sqlite · expo-updates · expo-glass-effect · expo-file-system · expo-print · date-fns. Runs in Expo Go: no custom native code.

The RTL layout depends on the new architecture: the `direction` style is parsed in the shared Fabric renderer, so it behaves the same on both platforms. On the old architecture it was iOS only.

SDK 58 is pinned deliberately. The store build of Expo Go supports exactly one SDK at a time, so do not bump it without confirming the Expo Go install moved too. iOS 16.4 is the oldest the app runs on.
