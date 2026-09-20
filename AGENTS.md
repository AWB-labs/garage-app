# Garage: notes for the next agent

A local-first car maintenance app. Read this before touching anything: most of it is knowledge that cost real debugging, and several items are traps you will fall into again if you do the obvious thing.

Two other docs matter:
- **DESIGN.md** is the design contract (tokens, motion policy with the reduce-motion fallback table, icon grammar, vocabulary, and the locked implementation of each signature moment). It is the source of truth. If you change a signature moment, update it there too.
- **README.md** is the user-facing setup and architecture map.

Garage had a Supabase backend, with accounts, sync and car sharing. It is gone: no accounts, no server, no network calls of any kind except the optional car-render CDN. The Postgres project has been deleted. Do not add a backend back without being asked, and if you are asked, read the history rather than this file: `git log` before the commit that removed it has the schema, the policies and the reasons.

## Verify like this

```bash
npx tsc --noEmit                     # strict, must be zero
npx expo export --platform ios       # proves the whole Metro graph, catches what tsc cannot
npx expo-doctor                      # 18/18
```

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

Nothing sits behind it. There is no server, no account and no sync, so a screen reads SQLite and that is the whole story. The only network call left in the app is the optional car render from imagin.studio, and the app is fully usable with it switched off.

```
src/theme/       tokens, motion policy, haptics, layout direction. NOTHING outside this folder hardcodes a color, size, radius, spring, duration, or edge.
src/i18n/        the dictionary and t(). NOTHING outside this folder holds a user-facing string.
src/db/          schema (WAL, user_version migrations), DAOs, the whole-garage swap a restore uses
src/stores/      garage (all entities + mutations), settings, sheets (open a sheet by kind)
src/lib/         derived logic: reminder urgency, health score, timeline merge, stats, formatting, labels, PDF, car imagery, photos, the backup file
src/components/ui/         primitives, incl. the bespoke Icon set (no icon libraries, ever)
src/components/signature/  the hero moments
src/components/sheets/     gesture sheets + SheetHost
src/app/                   expo-router routes
```

## Where the data lives, and how it survives a new phone

Two mechanisms, and they answer different questions. Keep them apart in copy and in your head.

**The phone's own backup, automatically.** `garage.db` sits in expo-sqlite's default directory, which on iOS is `<Documents>/SQLite` (`expo-sqlite/ios/SQLiteModule.swift` appends `SQLite` to `appContext.config.documentDirectory`, and that is `NSDocumentDirectory`: see `expo-modules-core/ios/Core/AppContextConfig.swift`). Photos go to `<Documents>/photos`. iOS puts `Documents/` in the device's iCloud backup unless a file is explicitly excluded, and nothing here excludes anything, so a new iPhone set up from that backup comes back whole. **Do not move either tree, and do not pass a `directory` to `openDatabaseAsync`**, without understanding that it takes the data out of the backup. `_layout.tsx` runs `checkpoint()` when the app leaves the foreground so the WAL is folded back into the main file rather than the backup catching it spread across two.

**The backup file, deliberately.** `src/lib/backup.ts`. One JSON file with the whole garage and every photo in it, handed to the share sheet, which is where "Save to Files" puts it in iCloud Drive. This is the half that crosses to Android, to a phone set up fresh, and out of Apple's hands entirely. Read that file's header comment before changing the format: the line-per-record layout, the ASCII escaping and the `end` sentinel each exist for a stated reason.

**Restoring replaces.** `replaceGarage` in the DAO swaps the entire garage in one exclusive transaction. Merging was considered and rejected: a months-old backup would resurrect every car and record deleted since, and nothing in the file says which rows those were. The confirmation states the loss before it states what arrives.

**The order of a restore is load bearing.** Photos are written first (their names are unique ids, so they cannot collide with what is already there), then the rows are swapped in one transaction, and only then are unreferenced photo files swept. Until that transaction commits the old garage is whole and still on screen, so a restore that throws halfway leaves the phone exactly as it was. Reverse any two of those steps and a failure leaves a garage full of missing pictures.

**A photo row stores a name, not a path.** `src/lib/photos.ts`. The absolute path contains the app container directory and iOS mints a new one on every reinstall and every restore, so a stored `file:///var/mobile/.../photos/x.jpg` is a dead link the moment the app is installed again: nothing crashes, every receipt just renders blank. `photoSource()` rebuilds the path against wherever the app lives today, and it also heals rows written before this by taking the basename off an old absolute path. Every `<Image>` that shows a stored photo goes through it.

## Language and direction

Garage speaks English and Arabic, and mirrors for Arabic. Both are one setting, `language`, in Settings.

**Every user-facing string lives in `src/i18n/strings/`, one namespace per file.** Keys are flat and dotted (`'service.history.title'`), never nested: the key union is a plain `keyof`, and a call site greps straight to the line that defines it. Components take `useT()`; code outside React (store actions, Alert bodies, the PDF builder, the backup writer) imports `t` from `@/i18n`, which resolves against the language at the moment the string is produced.

**The Arabic half of a namespace is typed off the English half**, so a missing key, a drifted spelling, or a plural translated as a single string is a compile error. `t`'s parameter list is derived from the English template, so a forgotten or misnamed `{placeholder}` does not compile either. "Fully translated" has to be something `tsc` can check.

**Arabic plurals need all six CLDR forms** (`zero one two few many other`), and the type enforces it. This is not pedantry: Arabic has a real dual, 3 to 10 takes a different ending from 11 to 99, and zero is normally phrased as a negation. An English `one`/`other` pair renders wrong about half the time it appears.

**Numbers and dates go through `useFormat()`** (`src/lib/useFormat.ts`), bound to language, unit and currency. Digits are Western in both languages, on purpose: it is what Egypt and the Gulf write in app interfaces, and it keeps Chivo Mono and the odometer's 0-9 digit strips exactly as designed. `groupDigits` pins `Intl.NumberFormat` to `'en-US'` for that reason; an Arabic locale there would return Arabic-Indic digits in a face that has no glyphs for them.

**Domain labels come from `src/lib/labels.ts`**, and every one takes `t` as its first argument. That is deliberate: a component rendering a label must have subscribed to the language, so a switch repaints it.

### Direction is Yoga's, not I18nManager's

`src/app/_layout.tsx` puts a `direction` style on the root view. Fabric hands it to Yoga, and every `flexDirection: 'row'`, `start`, `end`, `marginStart` and `paddingEnd` under it resolves against that, on both platforms. **There is no `I18nManager.forceRTL` in this app and there must not be one**: switching language is a re-render, not a restart, which is also what lets somebody flip back and forth while looking at a screen. This only works because the new architecture is on; on the old one the `direction` style was iOS only.

`src/theme/direction.ts` carries the rest. Read it before touching layout.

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

**A backup file is untrusted input.** It is a file on somebody's disk that can be truncated, hand-edited, or written by a Garage with columns this one does not have. Every row goes through the coercion in `backup.ts` on the way in, and one that fails is dropped rather than trusted or allowed to abort a whole restore. Do not "simplify" that into a cast.

**Do not build a backup as one string.** `JSON.stringify` over a garage with its photos base64-encoded is tens of megabytes, held twice, on exactly the phones with the longest history to lose. The writer streams a line at a time through a `FileHandle` and the reader streams back. `forEachLine`'s `wants` predicate exists so the pass that counts a file's contents can throw photo lines away byte by byte instead of ever assembling one.

**Every line of a backup is ASCII.** `asciiJson` escapes everything above `0x7e` into JSON's own `\uXXXX` form. That is what makes a byte offset a character offset, so a read chunk can be cut anywhere without splitting a character in half, and it keeps encode and decode to one `charCodeAt` each: Hermes provides no `TextEncoder`, and hand-rolled UTF-8 is a good way to corrupt somebody's Arabic notes. The file is still valid JSON.

**Accessibility.** A pressable `Card` is a single accessibility element in RN, so nested buttons inside it are unreachable unless the card passes `accessible={false}` (documented on the prop). Fullscreen overlays must be real modals: `Portal` takes `modal` and hides the host from assistive tech, because TalkBack has no equivalent of `accessibilityViewIsModal`.

**Sheets.** `GarageSheet` passes `animationConfigs` + `overrideReduceMotion`. Without them, bottom-sheet leaves `reduceMotion` unset and Reanimated **snaps** the sheet instantly under the OS reduce-motion flag instead of doing the short translate the motion policy specifies.

**Row ids are TEXT.** `newId()` returns `"mfd3k2-a8f2x9q1"`, not a uuid. Changing the shape would orphan every row already on a phone, and a backup file carries those ids verbatim, so it would also make every backup anybody already holds unrestorable.

**Nothing is ever seeded.** A garage starts empty and the first car is the one the person adds; a demo BMW sitting in somebody's garage reads as a real car and gets backed up as one. The seed module is gone, and `dropDemoVehicle()` in `src/stores/garage.ts` removes the leftover from phones that ran the old build. It finds that one car through `meta:seedVehicleId`, the marker the seed wrote, so it can never catch a real one,. Hydration calls it, once, before anything reads the tables. If you ever want demo data back, put it behind an explicit action in Settings, not on the startup path.

## Car imagery

`src/lib/carImage.ts`. imagin.studio renders a car from make/model/year. Three modes in Settings, held in one `carImageKey` setting: `''` (drawn silhouette, fully offline), `'img'` (their **public demo key**: real renders, but **watermarked**), or the user's own key (clean). Calling the CDN with **no** key returns a car under a dust cover, which is why demo mode exists. `resolveCarImage()` is what the hero and garage cards call.

## Quality bar

This code was reviewed by an adversarial multi-agent pass: 29 findings, each independently verified by a skeptic that read library source and was instructed to refute by default. 25 were confirmed and fixed; 4 were thrown out as misreadings of Yoga and Reanimated internals. Hold that bar. Do not "fix" a bug you have not grounded in the actual code, and when you are unsure how a library behaves, read the installed source in `node_modules` rather than guessing.

Copy rules: plain, active voice, exact vocabulary from DESIGN.md section 8 (Service not Maintenance; Upcoming / Due soon / Overdue; Low / Medium / Critical; Open / Monitoring / Fixed). **No em dashes or en dashes anywhere**, in either language, including code comments: use commas, colons, periods, middots.

Arabic copy: the glossary is `src/i18n/strings/domain.ts` and it is authoritative. Arabic punctuation is Arabic (`،` `؟` `؛`), never the Latin shapes. Tanween alif is written with the fathatan **before** the alif (`أولًا`, not `أولاً`). A proclitic never stands alone between spaces: write `لـ{email}`, not `لـ {email}`. Two of the glossary calls look like drift and are not: **Service is `الصيانة`**, because the English rule exists to keep the clinical word "Maintenance" out of the interface and صيانة is the everyday word said at the garage counter, while خدمة reads as customer service; and **Garage is `الجراج`**, the word people use, though the product name stays "Garage" wherever it names the app.

## Known open risks (unverified on device)

- **Nothing in the backup path has run on a phone.** The file format itself is verified: the writer, the reader and the chunked line splitter were lifted out of `src/lib/backup.ts` and exercised in Node over an in-memory handle, covering a round trip with Arabic, an emoji, an embedded newline and multi-megabyte photo lines, a record landing exactly on a chunk boundary, truncation detection, and `JSON.parse` agreeing with the streamed read. What that does **not** cover is everything below it: `File.pickFileAsync` presenting a real document picker, `FileHandle.writeBytes` against a real file system, `file.base64()` on a real photo, and the share sheet. Those want a device.
- **`replaceGarage` has never swapped a real garage.** It is one exclusive transaction and reads correctly, but the failure it protects against (a restore that throws halfway) has not been provoked.
- **Local migration 4 drops five tables and five columns** from installs sitting at `user_version` 3, through the same `user_version` gate as the others. Verified by reading, not by upgrading a database that already had rows. `DROP COLUMN` is refused for a column named by an index, view, trigger or foreign key; none of the five are, and the only index involved goes with its own table.
- **Photo names are a migration in disguise.** Rows written before this work hold absolute `file://` paths. `photoSource()` heals them by taking the basename, and that path is exercised by nothing but reading. A phone with existing photos is the test.
- **The route gate is gone, not fixed.** `Stack.Protected` went with the sign in screen, so the stack is now flat. That removes the risk rather than resolving it, but navigation is still what a bundle export does not exercise.
- **The ignition hero moved screens.** It was built for sign in and now opens the empty garage, bleeding past the gutter inside an `EmptyState`. The Skia geometry is unchanged and takes its width from `useWindowDimensions`, but it has not been seen in its new container, in either direction.
- **Nothing in Arabic has been seen rendered.** The whole i18n and RTL pass is verified by `tsc`, a bundle export and a reading of the Fabric source, and by nothing else. The mirrored layout, the Arabic faces, the line heights, and the switch-language-while-looking-at-a-screen path all want a phone.
- **The native stack transition does not mirror.** `animation: 'slide_from_right'` in the route layouts is physical on both platforms: Android's `rns_slide_in_from_right.xml` is a plain translate and Android does not mirror `fromXDelta`, and `RNSScreenStackAnimator.mm` has no RTL branch. It is left alone on purpose. Flipping only the animation would desynchronize it from the pop gesture, which stays on UIKit's native interactive edge because expo-router derives its navigation direction from `I18nManager.isRTL`, which Garage deliberately never sets. Making both agree needs either native RTL (which costs the restart-free language switch) or an undocumented navigation context override. Neither is worth guessing at without a device.
- **Tab labels are tighter in Arabic.** The two longest section names run about 44 to 48pt at 9pt in a cell that is screen width over six. They fit from a 375pt screen up. At the label role's 1.4x Dynamic Type cap they ellipsize below roughly 400pt, which English already does too, so Arabic reaches an existing ceiling slightly sooner rather than introducing a new one.
- **iOS pull-to-refresh**: the native `RefreshControl` threshold may not exactly match the 88pt sweep the Skia needle is mapped to, so a refresh can start with the needle slightly short of full sweep. Wants calibration on a real phone.
- **Severity dial**: it takes the sheet's content-panning gesture via a `waitFor` relation. It typechecks and is grounded in gorhom's source, but the feel has not been driven by a finger.
- Deleting the **only** service backing a reminder leaves that rule on its now-stale anchor (accepted tradeoff: the alternative wipes any rule added for work done before the app was, which has no backing record).
