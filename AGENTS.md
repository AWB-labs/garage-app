# Garage: notes for the next agent

A local-first car maintenance app. Read this before touching anything: most of it is knowledge that cost real debugging, and several items are traps you will fall into again if you do the obvious thing.

Three other docs matter:
- **DESIGN.md** is the design contract (tokens, motion policy with the reduce-motion fallback table, icon grammar, vocabulary, and the locked implementation of each signature moment). It is the source of truth. If you change a signature moment, update it there too.
- **README.md** is the user-facing setup and architecture map.
- **SUPABASE.md** is the backend: how to apply the migrations, the access model, and the schema rules that are load bearing.

## Verify like this

```bash
npx tsc --noEmit                     # strict, must be zero
npx expo export --platform ios       # proves the whole Metro graph, catches what tsc cannot
npx expo-doctor                      # 18/18
```

If you touched `supabase/migrations/` or `src/sync/`, also run the backend suite. It creates throwaway accounts, exercises every policy and both roles against the real database, and deletes them again:

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run verify:backend
```

65 checks, all must pass. It caught two bugs that `tsc` and a bundle export both waved through, and the regression guards for those are still in it. Count the `check()` call sites when you change it rather than incrementing the number from memory: it had drifted to 48 before anybody noticed. Never put the service role key in `.env`: the `EXPO_PUBLIC_` prefix is what inlines a value into the bundle, and that key bypasses every policy in the repo.

A bundle export proves the graph resolves. It does **not** exercise native modules, gestures, or animation, so anything you change in those areas is unverified until it runs on a device. Say so plainly rather than claiming it works.

## Stack constraints (do not drift)

- **Expo SDK 54, pinned on purpose.** Expo Go supports exactly one SDK at a time and the user's store build is on 54. The project was originally scaffolded on 57 and had to be migrated back. **Do not bump the SDK** unless the user confirms their Expo Go moved too.
- Install native-backed packages **only** with `npx expo install`, never `npm install <pkg>@latest`. Expo Go ships fixed native binaries; a newer JS package than the baked-in native code crashes or silently misbehaves.
- SDK 54 gives us Reanimated 4, FlashList v2, Skia 2, and gesture-handler 2.28. Every signature moment depends on that set.
- **expo-router is v6 here, not v7.** `Tabs` comes from `expo-router` and `BottomTabBarProps` from `@react-navigation/bottom-tabs` (the `expo-router/js-tabs` subpath is v7-only). `useIsFocused` is **not** re-exported by the router: import it from `@react-navigation/native`.
- `expo-image` and `expo-sharing` ship **no config plugin** at SDK 54. Listing them in `app.json` plugins is a hard startup error. The libraries themselves work fine.
- No custom native code, ever. It must keep running in Expo Go.

## Architecture

SQLite is the source of truth. Zustand hydrates **once** behind the splash (`_layout.tsx` holds the native splash until fonts and data are ready), then every mutation writes through the DAO and mirrors in memory. **Components never touch the database**, and never query in `renderItem`.

Supabase sits *behind* that, never in front of it. Screens never await the network: they read SQLite, and the sync engine reconciles in the background. Adding a `supabase.from(...)` call to a screen is the one change that would undo the whole design.

```
src/theme/       tokens, motion policy, haptics, layout direction. NOTHING outside this folder hardcodes a color, size, radius, spring, duration, or edge.
src/i18n/        the dictionary and t(). NOTHING outside this folder holds a user-facing string.
src/db/          schema (WAL, user_version migrations), DAOs, outbox, the mirrored member and profile tables
src/stores/      garage (all entities + mutations + who is on each car), settings, auth, sheets (open a sheet by kind)
src/sync/        engine (push/pull/reconcile), mapping (camelCase <-> snake_case), sharing, nudge
src/lib/         derived logic: reminder urgency, health score, timeline merge, stats, formatting, labels, attribution, PDF, car imagery, supabase client
src/components/ui/         primitives, incl. the bespoke Icon set (no icon libraries, ever)
src/components/signature/  the hero moments
src/components/sheets/     gesture sheets + SheetHost
src/app/                   expo-router routes
supabase/migrations/       Postgres schema and RLS. See SUPABASE.md.
```

## The backend is optional, and that is a feature

With no `EXPO_PUBLIC_SUPABASE_*` in the environment, `isSupabaseConfigured` is false and Garage is exactly the app it always was: local only, no sign in screen, no sync. Every backend entry point checks this. When you add a feature that touches the network, check it too, and make the offline path the one that works.

## Language and direction

Garage speaks English and Arabic, and mirrors for Arabic. Both are one setting, `language`, in Settings.

**Every user-facing string lives in `src/i18n/strings/`, one namespace per file.** Keys are flat and dotted (`'service.history.title'`), never nested: the key union is a plain `keyof`, and a call site greps straight to the line that defines it. Components take `useT()`; code outside React (store actions, the sync engine, Alert bodies, the PDF builder) imports `t` from `@/i18n`, which resolves against the language at the moment the string is produced.

**The Arabic half of a namespace is typed off the English half**, so a missing key, a drifted spelling, or a plural translated as a single string is a compile error. `t`'s parameter list is derived from the English template, so a forgotten or misnamed `{placeholder}` does not compile either. "Fully translated" has to be something `tsc` can check.

**Arabic plurals need all six CLDR forms** (`zero one two few many other`), and the type enforces it. This is not pedantry: Arabic has a real dual, 3 to 10 takes a different ending from 11 to 99, and zero is normally phrased as a negation. An English `one`/`other` pair renders wrong about half the time it appears.

**Numbers and dates go through `useFormat()`** (`src/lib/useFormat.ts`), bound to language, unit and currency. Digits are Western in both languages, on purpose: it is what Egypt and the Gulf write in app interfaces, and it keeps Chivo Mono and the odometer's 0-9 digit strips exactly as designed. `groupDigits` pins `Intl.NumberFormat` to `'en-US'` for that reason; an Arabic locale there would return Arabic-Indic digits in a face that has no glyphs for them.

**Domain labels come from `src/lib/labels.ts`**, and every one takes `t` as its first argument. That is deliberate: a component rendering a label must have subscribed to the language, so a switch repaints it.

### Direction is Yoga's, not I18nManager's

`src/app/_layout.tsx` puts a `direction` style on the root view. Fabric hands it to Yoga, and every `flexDirection: 'row'`, `start`, `end`, `marginStart` and `paddingEnd` under it resolves against that, on both platforms. **There is no `I18nManager.forceRTL` in this app and there must not be one**: switching language is a re-render, not a restart, which is also what lets somebody flip back and forth while looking at a screen. This only works because the new architecture is on; on the old one the `direction` style was iOS only.

`src/theme/direction.ts` carries the rest. Read it before touching layout.

## Sync

One cycle, in `src/sync/engine.ts`: claim invitations, pull membership, reconcile, push the outbox, pull each table, reload the stores from SQLite.

- **Conflict resolution is "a pending local write wins".** Push runs before pull, and a row still in the outbox when the pull lands is skipped. Between devices, later write wins.
- **The outbox holds one entry per row, not a log.** Repeated edits collapse onto the queued entry and keep its sequence number. Push order is table first, sequence second, so a car always reaches the server before the services pointing at it.
- **Applying a pulled row goes through the same DAO functions a user edit does**, so it is wrapped in `withRemoteApply` to suppress queueing. Without that, every pull immediately re-queues everything it just received.
- **The pull cursor re-reads a minute of history.** `updated_at` is stamped at statement time and rows become visible at commit time, so a strict cursor can step over a slow transaction forever. Applying is idempotent, so the overlap is free.
- **`synced_vehicles` is how a revoked share is told apart from an offline creation.** A car in that table that the membership pull no longer returns has been taken away and leaves the phone. A car that was never in it has simply not been pushed yet.
- **The membership pull reads everybody, not just you.** One query answers "what may I read", "may I write to it", and "who else is on it", because RLS already scopes `vehicle_members` to your own cars. Your own rows are filtered out of it by id as well as by policy, so a loosened policy could never widen what this phone believes it owns. **The result is written to SQLite after the vehicle pull, not with the rest of the membership work**: on a first sync it names cars that do not exist locally yet, and the local mirror has a foreign key to them.

## Sharing and attribution

Sharing itself is `src/sync/sharing.ts` plus `car/[id]/members.tsx`: invite by email, editor or viewer, remove, leave. That part is online only and always was.

What every log entry now carries is **who added it**. `service_records`, `issues`, `notes` and `mileage_logs` each have a `created_by`, and the rules around it are worth knowing before you touch any of them:

- **The server owns the column, the client only reads it.** A trigger stamps `auth.uid()` on insert and restores the old value on update, so nothing the client sends can set or move it. `*ToRemote` in `src/sync/mapping.ts` deliberately does not include it. The local write stamps the same id at creation time so a row reads correctly before its first sync, but that value is a mirror, not the source.
- **It is immutable on purpose.** An editor correcting somebody else's record does not become its author, and a whole-row upsert (which is what every push is) cannot quietly reassign one.
- **Names come from a local mirror, never a query.** `vehicle_members` and `profiles` are mirrored into SQLite by the sync engine and hydrated into the garage store, so a shared car reads the same offline as online and no component ever resolves a user id itself. Profiles are **never deleted** from that mirror: a person can log a service and later be removed from the car, and that service still has to render as a name.
- **`useAttribution(vehicleId)` is the only way to read it.** It is resolved once per screen and passed down to rows, not called per row: rows live in recycled FlashList cells and a stable object is what keeps `React.memo` working. It returns `by()` for a caption ("Added by Sara") and `name()` for a labelled row that already says "Logged by".
- **Nothing is attributed on a car only one person can see.** `shared` gates the whole feature, so a garage of one, and every build with no backend, looks exactly as it did before.

Both detail screens and every list show it. The chooser marks the cars themselves: somebody else's car reads from `vehicle.role`, not from the member list, because the role arrives with the car on the first sync while the mirror lands a cycle later.

## Traps (each one already bit us)

**Never write `left` / `right` / `marginLeft` / `paddingRight` in a style. Use `start` / `end` / `marginStart` / `paddingEnd`.** This is not a style preference. Under a natively RTL root (any phone whose system language is Arabic, which is most of this audience) Fabric rewrites every physical edge on every node into its logical counterpart *before layout runs*, then resolves it against that node's own direction. Grounded in `ReactCommon/react/renderer/components/view/YogaLayoutableShadowNode.cpp`, `swapLeftAndRightInYogaStyleProps`. So a physical `left` means one thing on an English phone and the opposite on an Arabic one, while `start`/`end` mean the same thing everywhere. The rewrite covers position, padding, margin, border widths, border colors and border radii.

**Three things Yoga does not flip.** They are the only places direction is handled by hand:
- `transform: translateX`. Never mirrored. Multiply by `flipX` from `useDirection()`. The tab bar tick is the live example.
- Skia and SVG canvases. They draw in their own coordinates. Mirror deliberately with `mirror`, and only where mirroring means something: the timeline rail, the ignition car, the spend chart's month order and the drawn silhouette mirror. **The gauges and the odometer do not.** A gauge is an instrument and an instrument reads the same in every language; Western numerals run left to right in Arabic too.
- Anything from `measureInWindow`, which returns physical pixels from the physical left edge whatever the direction. Feed those through `pinLeft` / `pinRight`, which emit `start`/`end` and so survive the rewrite above. `ExpandingHero` and `RadialFab` both depend on this: get it wrong and the expanding card flies in from the wrong side.

**`flexDirection: 'row'` is already correct.** Yoga reverses it under RTL. Writing `'row-reverse'` to "add RTL support" double flips and is a bug.

**Chevrons carry direction, not meaning.** Use `forwardChevron(isRTL)` / `backChevron(isRTL)` from `@/theme`. A hardcoded `chevronRight` on a disclosure points against reading order in Arabic.

**Arabic type is not Latin type with a different font.** `label` loses its letter spacing and its uppercase transform in `arabicType`, because Arabic is cursive: tracking is inserted between glyphs and prises apart letters that are required to join, and there is no upper case to transform to. Line heights go up about 15%, or the dots below and hamzas above clip on Android. If you add an inline `letterSpacing` to a label, you have just overridden that back.

**Do not concatenate a translated string with a literal.** `` `${status.label} overdue` `` was a real bug in `health.ts`: it rendered "تغيير الزيت overdue", and even translated it would join in the wrong order, because the two languages put the pieces on opposite sides. One whole template per case with a `{label}` placeholder.

**CSS in the PDF does not mirror either.** `padding: 5pt 6pt 5pt 0` is physical and `dir="rtl"` will not touch it. Use `padding-inline` / `padding-block` in `src/lib/pdf.ts`.

**`language` is the one setting that does not sync.** `user_settings` has four columns and none of them is language, deliberately: it describes the phone, not the garage, and it defaults to following the phone's own locale. `LOCAL_ONLY_SETTING_KEYS` in `src/db/dao.ts` is what stops `writeSetting` queueing a pointless push for it. If you ever do sync it, that needs a migration and a `verify:backend` run.

**Route params.** The `[id]` segment belongs to the parent `car/[id]` route. A tab screen does **not** automatically see it when navigated to programmatically. Every section screen resolves its car through `useRouteVehicle()` (`src/lib/useRouteVehicle.ts`), which falls back to the store's active car. Use that hook; going back to raw `useLocalSearchParams` in a tab screen makes the screen render blank the moment the param is dropped. That is exactly why every section except the dashboard was once empty.

**FlashList v2 recycling.** Cells are keyed by recycle-pool key, not by item id, so the same `Animated.View` instance is handed a different item as you scroll. Consequences, all learned the hard way:
- **Never put a Reanimated `layout` / `LinearTransition` on anything inside a cell.** It springs row height on every recycle, and it cannot animate a reorder anyway, because FlashList moves the cell, not your view.
- `entering` animations replay whenever a new pool key is minted (that is, mid-scroll). Every list gates them behind an entrance-window ref. Copy the pattern from `issues.tsx`.
- Any per-row shared value must reset when the cell is handed a different item (see `ReminderCard`'s `lastRuleId` guard).
- **One Skia canvas per screen region, never inside a cell.** `RewardPulse` is deliberately plain Reanimated for this reason.
- FlashList needs a height-bounded parent and does not set `flex: 1` on itself. If a list renders nothing, check that first.

**Animating layout properties.** The tab bar used to animate `flex` through a layout transition and the icons visibly shoved each other. It is now fixed-width cells with one amber tick sliding on a spring. Do not reintroduce layout animation there.

**Overlap in the FAB bloom.** Actions used to sit on a polar arc, and a long label ("Update mileage") ran under its neighbour's button. They now sit one per horizontal band, which makes overlap impossible at any label length or text size. If you restore the arc, you must actually solve the label collision, not eyeball it at one screen width.

**Reminder anchors are derived, never stamped.** `logService` / `updateService` / `deleteService` all call `reanchorReminders`, which finds the newest matching service and sets the anchor from it. Blind-stamping means back-dating an old service resets a reminder as if it were done today. A rule with **no** matching service keeps its existing anchor: a rule added for work done before the app was (an inspection, a battery, a custom "Brake fluid") has no backing record and would be silently wiped otherwise. Custom reminders match on `customLabel`, which is why "Mark done" carries `prefillCustomLabel` into the sheet.

**Dates.** Records persist as ISO instants (UTC). Anything that buckets by month or year must format the parsed instant in **local** time (`format(new Date(s.date), 'yyyy-MM')`), never slice the UTC string. Slicing made Stats disagree with the Service log across the midnight boundary and silently drop costs out of the chart window, so the bars stopped summing to the total above them. Do not "fix" this by changing the persistence format: existing rows are instants, and `new Date('2026-01-01')` parses as UTC midnight, which reintroduces the same off-by-one from the other side.

**Haptics have exactly one owner per action.** The reward moment fires from the Service screen only when it is **focused**, and only when a service actually advanced a reminder's anchor (not when the rule was merely edited); it does not fire `haptic.save` because the sheet already did. `SegmentedControl` takes a `hapticFor` override so a caller that owns its own haptic (marking an issue Fixed is a *save*, not a *pick*) does not double-buzz. Before adding a haptic, check who else fires on that path.

**Accessibility.** A pressable `Card` is a single accessibility element in RN, so nested buttons inside it are unreachable unless the card passes `accessible={false}` (documented on the prop). Fullscreen overlays must be real modals: `Portal` takes `modal` and hides the host from assistive tech, because TalkBack has no equivalent of `accessibilityViewIsModal`.

**Sheets.** `GarageSheet` passes `animationConfigs` + `overrideReduceMotion`. Without them, bottom-sheet leaves `reduceMotion` unset and Reanimated **snaps** the sheet instantly under the OS reduce-motion flag instead of doing the short translate the motion policy specifies.

**Row ids are TEXT, everywhere, including Postgres.** `newId()` returns `"mfd3k2-a8f2x9q1"`, not a uuid, and offline-first means a row has its final id before it has ever seen a server. Migrating the primary keys to `uuid` would orphan every row already on a phone.

**Photos never sync.** They are local file paths, and the Postgres schema has no column for them at all. `upsertVehicleFromRemote` and friends deliberately preserve `photoUri` / `photoUris` on conflict rather than taking the pulled value: a pulled row that wrote its missing photo list over the local one would silently wipe every receipt image on the device.

**Deleting is a tombstone, not a DELETE.** A hard delete cannot propagate. `deleted_at` is what other devices see. The one exception is local SQLite, which does hard delete and cascades children; that is fine because the vehicle tombstone makes every device cascade its own children the same way, which is also why deleted children get no outbox entries of their own.

**RLS helper functions must stay `SECURITY DEFINER` and must keep returning `SETOF`.** The first stops the recursion you get from a `vehicle_members` policy that reads `vehicle_members`. The second lets policies read `x in (select app.f())`, which Postgres evaluates once per query instead of once per row. Do not add `FORCE ROW LEVEL SECURITY`: the triggers depend on definer functions bypassing RLS as the table owner.

**A trigger that touches a second table must be SECURITY DEFINER if a cascade can reach it.** Referential actions run as the table owner, but the ordinary triggers they fire run as whoever is holding the knife, and for account deletion that is `supabase_auth_admin`, which has no rights on our tables. This made accounts that owned a car impossible to delete. Full story in SUPABASE.md.

**`INSERT ... RETURNING` makes Postgres check the SELECT policy too.** Adding `.select()` to a `supabase-js` insert changes what RLS has to allow, which is how car creation broke once already. If you add `.select()` to a write, check the read policy covers the new row at that instant, not a moment later once triggers have run.

**`created_by` is not a foreign key, and must not become one.** Both `ON DELETE` actions are traps. Cascade deletes a car's history when a member deletes their account. Set null issues an UPDATE on the log table as part of the referential action, that UPDATE fires the stamping trigger, and the trigger restores the value the action just cleared, so the row ends up violating the constraint from inside a cascade: the account deletion failure above, rebuilt from parts. The column cannot hold garbage anyway, because the trigger is the only thing that ever writes it and what it writes is `auth.uid()`.

**A pulled `created_by` is coalesced, not taken.** `upsertServiceFromRemote` and friends write `COALESCE(excluded.createdBy, <table>.createdBy)`, the same care `photoUri` gets. The server is authoritative when it has an answer, but a null from a row that predates attribution would otherwise blank an answer the phone already knows is right.

**The local `vehicle_members` mirror has a foreign key to `vehicles`.** So it is replaced *after* the vehicle pull, and rows naming a car this phone does not have are dropped rather than inserted. Write it before the cars land and the insert is rejected. They arrive on the next cycle.

**Do not join the name onto the membership row.** `profiles` is its own local table and its own store list because the two have different lifetimes: membership is replaced wholesale on every sync, names are only ever added. A join would make a log entry from somebody who has since left the car render as "Someone else".

**Sharing is the one online-only surface.** Membership is a claim about somebody else's account, so queueing "add this stranger" for later would show access that may never be granted. `src/sync/sharing.ts` talks to Postgres directly and says so when it cannot reach it. Do not route it through the outbox.

**A build does not get your `.env`.** `EXPO_PUBLIC_*` values are inlined when the bundle is built, `.env` is gitignored, and EAS Build uploads the project the way git sees it, so the file never arrives. The result is not a crash, which is what makes it expensive: `isSupabaseConfigured` goes false, `authStatus` resolves to `'disabled'`, the route gate treats that as signed in, and a store build installs as the local-only app with no sign in screen at all. It shipped once. The credentials now live as EAS environment variables (`eas env:list production`), each profile in `eas.json` names its environment, and `app.config.js` throws on an EAS build that is missing either one. `GARAGE_ALLOW_NO_BACKEND=1` is the deliberate opt out. Keep `app.config.js` a guard only: everything static stays in `app.json`.

**Nothing is ever seeded.** A garage starts empty and the first car is the one the person adds: a demo BMW in an account syncs to every device they own and reads as a real car. The seed module is gone, and `dropDemoVehicle()` in `src/stores/garage.ts` removes the leftover from phones that ran the old build. It finds that one car through `meta:seedVehicleId`, the marker the seed wrote, so it can never catch a real one, and it deletes under `withRemoteApply` so the cleanup does not push a tombstone. Hydration calls it; `adoptLocalData` calls it again rather than depend on which one lands first. If you ever want demo data back, put it behind an explicit action in Settings, not on the startup path.

## Car imagery

`src/lib/carImage.ts`. imagin.studio renders a car from make/model/year. Three modes in Settings, held in one `carImageKey` setting: `''` (drawn silhouette, fully offline), `'img'` (their **public demo key**: real renders, but **watermarked**), or the user's own key (clean). Calling the CDN with **no** key returns a car under a dust cover, which is why demo mode exists. `resolveCarImage()` is what the hero and garage cards call.

## Quality bar

This code was reviewed by an adversarial multi-agent pass: 29 findings, each independently verified by a skeptic that read library source and was instructed to refute by default. 25 were confirmed and fixed; 4 were thrown out as misreadings of Yoga and Reanimated internals. Hold that bar. Do not "fix" a bug you have not grounded in the actual code, and when you are unsure how a library behaves, read the installed source in `node_modules` rather than guessing.

Copy rules: plain, active voice, exact vocabulary from DESIGN.md section 8 (Service not Maintenance; Upcoming / Due soon / Overdue; Low / Medium / Critical; Open / Monitoring / Fixed). **No em dashes or en dashes anywhere**, in either language, including code comments: use commas, colons, periods, middots.

Arabic copy: the glossary is `src/i18n/strings/domain.ts` and it is authoritative. Arabic punctuation is Arabic (`،` `؟` `؛`), never the Latin shapes. Tanween alif is written with the fathatan **before** the alif (`أولًا`, not `أولاً`). A proclitic never stands alone between spaces: write `لـ{email}`, not `لـ {email}`. Two of the glossary calls look like drift and are not: **Service is `الصيانة`**, because the English rule exists to keep the clinical word "Maintenance" out of the interface and صيانة is the everyday word said at the garage counter, while خدمة reads as customer service; and **Garage is `الجراج`**, the word people use, though the product name stays "Garage" wherever it names the app.

## Known open risks (unverified on device)

- **The sync engine has never run.** The schema and every query it makes are tested against the live database (see SUPABASE.md), but no cycle has executed end to end: not the outbox, not the cursor bookkeeping, not the reconcile pass, not the first sign in adoption. That needs a phone.
- **The route gate uses `Stack.Protected`.** It is the first-class API in expo-router 6 and reads correctly, but navigation is exactly what a bundle export does not exercise. The failure mode if it is wrong is loud (a blank screen or an immediate error), not subtle.
- **Local migration 2 adds a column with `ALTER TABLE`.** `vehicles.role` lands on existing installs through the `user_version` gate. Verified by reading, not by upgrading a real database that already had rows.
- **Local migration 3 does the same, four times over**, plus two new tables. `createdBy` on each log table and the `vehicle_members` / `profiles` mirror land through the same gate, with the same caveat: read, not run against a database that already had rows.
- **Attribution has never made a round trip.** The migration is not on the live project yet, so the stamping trigger, the immutability guard, and the engine's unfiltered member query with its profile embed are all verified by `tsc`, a bundle export, and reading. `verify:backend` has checks for every one of them and has not been run against a database that has the migration. That is the first thing to do with a connection.
- **Sign out clears the garage from the phone** after a best effort push. If that push fails while offline, unsynced changes are gone. The confirmation says so and shows the count, but the tradeoff is deliberate: leaving the cars behind means the next person to open the app sees somebody else's garage.

- **Nothing in Arabic has been seen rendered.** The whole i18n and RTL pass is verified by `tsc`, a bundle export and a reading of the Fabric source, and by nothing else. The mirrored layout, the Arabic faces, the line heights, and the switch-language-while-looking-at-a-screen path all want a phone.
- **The native stack transition does not mirror.** `animation: 'slide_from_right'` in the route layouts is physical on both platforms: Android's `rns_slide_in_from_right.xml` is a plain translate and Android does not mirror `fromXDelta`, and `RNSScreenStackAnimator.mm` has no RTL branch. It is left alone on purpose. Flipping only the animation would desynchronize it from the pop gesture, which stays on UIKit's native interactive edge because expo-router derives its navigation direction from `I18nManager.isRTL`, which Garage deliberately never sets. Making both agree needs either native RTL (which costs the restart-free language switch) or an undocumented navigation context override. Neither is worth guessing at without a device.
- **Tab labels are tighter in Arabic.** The two longest section names run about 44 to 48pt at 9pt in a cell that is screen width over six. They fit from a 375pt screen up. At the label role's 1.4x Dynamic Type cap they ellipsize below roughly 400pt, which English already does too, so Arabic reaches an existing ceiling slightly sooner rather than introducing a new one.
- **iOS pull-to-refresh**: the native `RefreshControl` threshold may not exactly match the 88pt sweep the Skia needle is mapped to, so a refresh can start with the needle slightly short of full sweep. Wants calibration on a real phone.
- **Severity dial**: it takes the sheet's content-panning gesture via a `waitFor` relation. It typechecks and is grounded in gorhom's source, but the feel has not been driven by a finger.
- Deleting the **only** service backing a reminder leaves that rule on its now-stale anchor (accepted tradeoff: the alternative wipes any rule added for work done before the app was, which has no backing record).
