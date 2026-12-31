# Garage: notes for the next agent

A local-first car maintenance app. Read this before touching anything: most of it is knowledge that cost real debugging, and several items are traps you will fall into again if you do the obvious thing.

Two other docs matter:
- **DESIGN.md** is the design contract (tokens, motion policy with the reduce-motion fallback table, icon grammar, vocabulary, and the locked implementation of each signature moment). It is the source of truth. If you change a signature moment, update it there too.
- **README.md** is the user-facing setup and architecture map.

Garage had a Supabase backend, with accounts, sync and car sharing. It is gone: no accounts, no server, no network calls except the optional car-render CDN and the check for an over-the-air update. The Postgres project has been deleted. Do not add a backend back without being asked, and if you are asked, read the history rather than this file: `git log` before the commit that removed it has the schema, the policies and the reasons.

## Verify like this

```bash
npx tsc --noEmit                     # strict, must be zero
npx expo export --platform ios       # proves the whole Metro graph, catches what tsc cannot
npx expo-doctor                      # 20/20
```

A bundle export proves the graph resolves. It does **not** exercise native modules, gestures, or animation, so anything you change in those areas is unverified until it runs on a device. Say so plainly rather than claiming it works.

## Stack constraints (do not drift)

- **Expo SDK 58, pinned on purpose.** The store build of Expo Go supports exactly one SDK at a time, and it has been on 58 since 14 December 2026. Moved up from 54 in one go, at the user's request. **Do not bump the SDK** unless the user asks or confirms their Expo Go moved too.
- Install native-backed packages **only** with `npx expo install`, never `npm install <pkg>@latest`. Expo Go ships fixed native binaries; a newer JS package than the baked-in native code crashes or silently misbehaves.
- SDK 58 gives us React Native 0.88, Reanimated 4.7, FlashList v2, Skia 2.14, and gesture-handler 3. Every signature moment depends on that set. The floor is iOS 16.4.
- **React Navigation is not a dependency and must not become one.** expo-router carries its own fork: `Tabs` and `BottomTabBarProps` come from `expo-router/js-tabs`, `useIsFocused` from `expo-router`. A custom tab bar gets `emitter` and `navigateToTab`, not `navigation`.
- **expo-router no longer copies a parent's params down** on an imperative navigation, so a section that wants the car goes through `useRouteVehicle()`. See Route params below.
- **expo-file-system: use the `Sync` names.** `copy`, `move`, `write`, `readBytes` and `writeBytes` became async between SDK 56 and 58, with the old behavior moved to `copySync` and friends. A forgotten `await` compiles, returns a promise nobody looks at, and reports a photo or a backup as saved before it is.
- **A Skia `SkPath` is immutable.** Draw into `Skia.PathBuilder.Make()` and hand the canvas `.build()`.
- React Native ships strict types: a ref is `useRef<ViewInstance>`, never `useRef<View>`, and nothing imports from `react-native/Libraries`.
- If `npm install` ever reports a peer conflict, do not reach for `--legacy-peer-deps`: EAS runs a plain `npm ci` and fails on the lockfile it leaves behind.
- No custom native code, ever. It must keep running in Expo Go.

## Architecture

SQLite is the source of truth. Zustand hydrates **once** behind the splash (`_layout.tsx` holds the native splash until fonts and data are ready), then every mutation writes through the DAO and mirrors in memory. **Components never touch the database**, and never query in `renderItem`.

Nothing sits behind it. There is no server, no account and no sync, so a screen reads SQLite and that is the whole story. Two network calls are left in the app: the optional car render from imagin.studio, and `expo-updates` asking Expo for a newer bundle on launch. Neither carries a record, neither is ever awaited by a screen, and the app is fully usable with both unreachable.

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

## Fuel: the arithmetic

All of it is in `src/lib/fuel.ts`, and none of it is stored. It was matched figure for figure against the app it was modelled on, so change it only with a worked example in hand.

- **Consumption is full tank to full tank.** A reading belongs to the fuel-up that closes a stretch: distance since the last full tank, over the liters that went in since it.
- **Liters are `cost / pricePerLiter`**, derived on read. There is no liters column to fall out of step.
- **The first full tank is a baseline.** Its liters and its cost are in no average. Counting them charges a tank to zero kilometers and inflates cost per km by about an eighth on a short log.
- **A partial fuel-up carries forward** into the next full tank. Dropping it reports a consumption the car never had, which is also why the backup reader keeps a fuel row whose grade it does not recognize.
- **Averages are totals divided**, never an average of the readings.
- A month's spend is everything paid in it. Its consumption and cost per km cover only the stretches that closed in it.
- **Read typed numbers with `parseDecimal`**, not `replace(/[^0-9.]/g, '')`. The decimal pad shows the phone region's separator, so on a comma phone the old way turns 24,50 into 2450. The service cost field still does it the old way.

## My car: fluids and rules

`src/app/car/[id]/my-car.tsx`, pushed from the dashboard like Service.

- **A fluid holds no interval.** The interval is a reminder rule, found by `fluidRule()` in `src/lib/fluids.ts` with the same match `reanchorReminders` uses: by service type, and by name when the type is custom. That is why `FluidType` is cut out of `ServiceType` rather than being its own list. Do not add an interval column to `fluids`: the two would disagree, and only one of them nags.
- **`saveFluid` writes the rule first, then the fluid.** The rule is looked up, so a save that fails halfway and is tried again updates it. The other order leaves the fluid in twice.
- **An interval field nobody touched keeps the rule as it is.** Reading an untouched empty field as "no interval" deletes a reminder of the same name that was made in Service. Clearing a field that had something in it does remove the rule, on purpose.
- A fluid's type and name are fixed once saved, because changing them strands its services and its reminder.
- `addReminder` re-anchors after inserting, so a new rule counts from the last matching service when there is one.
- **Time owned is counted in local calendar days** (`src/lib/ownership.ts`) from `purchaseDate`, never from `createdAt`: joining the app is not buying the car.
- **Both photo pickers go through `pickPhoto()`, with no crop step.** On iOS that step is a fixed square, and it cuts the ends off a car. `isCutout()` decides between drawing a picture whole and filling a frame with it, by whether it is a PNG.
- `enginePhotoUri` is a photo like any other, which means `referencedPhotos` in `backup.ts` has to list it. Anything it misses is left out of backups **and deleted from disk** by the sweep after a restore.

## Over the air updates

`expo-updates`, one channel per EAS build profile, `runtimeVersion` on the `appVersion` policy. The README has the commands.

- **`version` in app.json is the compatibility key.** An update reaches every build that shares it, so any native change (a package with native code, a config plugin, an SDK bump) must bump `version` before the next build. Skip it and an update can land JavaScript on a binary that lacks the module it calls, which is a crash on launch.
- **Migrations outlive a rollback.** Rolling an update back restores the old JavaScript, not the old database: that code then runs against a higher `user_version`, which `migrate()` tolerates only because it never looks. So a migration shipped over the air has to be additive. Never `DROP` or rename in one.
- The app never reloads itself. `UpdateReady` in Settings offers it, because a silent reload would throw away a half-filled sheet.
- The request carries a random install id and, after a crash, the error text. `docs/privacy.html` says so. Keep the two in step.
- Nothing here runs in Expo Go, where `Updates.isEnabled` is false.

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
- `transform: translateX`. Never mirrored. Multiply by `flipX` from `useDirection()`. The section bar's lens is the live example.
- Skia and SVG canvases. They draw in their own coordinates. Mirror deliberately with `mirror`, and only where mirroring means something: the timeline rail, the ignition car, the spend chart's month order and the drawn silhouette mirror. **The gauges and the odometer do not.** A gauge is an instrument and an instrument reads the same in every language; Western numerals run left to right in Arabic too.
- Anything from `measureInWindow`, which returns physical pixels from the physical left edge whatever the direction. Feed those through `pinLeft` / `pinRight`, which emit `start`/`end` and so survive the rewrite above. `ExpandingHero` and `RadialFab` both depend on this: get it wrong and the expanding card flies in from the wrong side.

**`flexDirection: 'row'` is already correct.** Yoga reverses it under RTL. Writing `'row-reverse'` to "add RTL support" double flips and is a bug.

**Chevrons carry direction, not meaning.** Use `forwardChevron(isRTL)` / `backChevron(isRTL)` from `@/theme`. A hardcoded `chevronRight` on a disclosure points against reading order in Arabic.

**Arabic type is not Latin type with a different font.** `label` loses its letter spacing and its uppercase transform in `arabicType`, because Arabic is cursive: tracking is inserted between glyphs and prises apart letters that are required to join, and there is no upper case to transform to. Line heights go up about 15%, or the dots below and hamzas above clip on Android. If you add an inline `letterSpacing` to a label, you have just overridden that back.

**Do not concatenate a translated string with a literal.** `` `${status.label} overdue` `` was a real bug in `health.ts`: it rendered "تغيير الزيت overdue", and even translated it would join in the wrong order, because the two languages put the pieces on opposite sides. One whole template per case with a `{label}` placeholder.

**CSS in the PDF does not mirror either.** `padding: 5pt 6pt 5pt 0` is physical and `dir="rtl"` will not touch it. Use `padding-inline` / `padding-block` in `src/lib/pdf.ts`.

**Route params.** The `[id]` segment belongs to the parent `car/[id]` route, and expo-router does **not** hand it to a tab screen. `car/[id]/_layout.tsx` therefore provides it through `RouteVehicleContext`, and every section screen resolves its car through `useRouteVehicle()` (`src/lib/useRouteVehicle.ts`). Going back to raw `useLocalSearchParams` in a section makes it render blank. Falling back to the store's active car makes it render the **wrong** car whenever the two differ, which is worse: that screen has buttons that log things. Both have happened. Test section changes with two cars, on the one that is not active.

**FlashList v2 recycling.** Cells are keyed by recycle-pool key, not by item id, so the same `Animated.View` instance is handed a different item as you scroll. Consequences, all learned the hard way:
- **Never put a Reanimated `layout` / `LinearTransition` on anything inside a cell.** It springs row height on every recycle, and it cannot animate a reorder anyway, because FlashList moves the cell, not your view.
- `entering` animations replay whenever a new pool key is minted (that is, mid-scroll). Every list gates them behind an entrance-window ref. Copy the pattern from `issues.tsx`.
- Any per-row shared value must reset when the cell is handed a different item (see `ReminderCard`'s `lastRuleId` guard).
- **One Skia canvas per screen region, never inside a cell.** `RewardPulse` is deliberately plain Reanimated for this reason.
- FlashList needs a height-bounded parent and does not set `flex: 1` on itself. If a list renders nothing, check that first.

**Animating layout properties.** The tab bar used to animate `flex` through a layout transition and the icons visibly shoved each other. It is now fixed cells with one amber lens sliding and stretching on transforms. Do not reintroduce layout animation there.

**The section bar floats, so it takes no layout space.** Every section pads the end of its scroll content, and anything it pins to the bottom, by `useTabBarClearance()` from `CarTabBar.tsx`. Forget it and the last row sits under the glass where nobody can tap it. React Navigation's own `useBottomTabBarHeight` reports the wrong number here, because a custom bar never tells it.

**Glass goes through `GlassSurface`.** It must not be faded, and neither must any parent of it: below full opacity Liquid Glass stops rendering. That is why the bar has no entrance animation. `NativeTabs` was considered for the real system bar and rejected: iOS folds a sixth tab into a More screen, and it takes SF Symbols, not our icons.

**The poster hero places type by its capitals, not its line box.** `PosterHero.tsx` holds cap height, ascent and mark height for Big Shoulders and Cairo, read out of the font files. Change either display face and those numbers have to be read again, or the lettering slides out from behind the car and an alif's hamza is clipped by the scroll view. The letters sit **under** the Skia canvas: their fade ends on solid page color and would cut a line through the glow if it were on top. The expanding card lands on `posterStage()`, so move the car there and nowhere else.

**A blurred Skia shape needs about 2.5 times its blur in clear canvas on every side.** The odometer's glow had one, and the canvas edge cut it off square.

**Overlap in the FAB bloom.** Actions used to sit on a polar arc, and a long label ("Update mileage") ran under its neighbour's button. They now sit one per horizontal band, which makes overlap impossible at any label length or text size. If you restore the arc, you must actually solve the label collision, not eyeball it at one screen width.

**Reminder anchors are derived, never stamped.** `logService` / `updateService` / `deleteService` all call `reanchorReminders`, which finds the newest matching service and sets the anchor from it. Blind-stamping means back-dating an old service resets a reminder as if it were done today. A rule with **no** matching service keeps its existing anchor: a rule added for work done before the app was (an inspection, a battery, a custom "Brake fluid") has no backing record and would be silently wiped otherwise. Custom reminders match on `customLabel`, which is why "Mark done" carries `prefillCustomLabel` into the sheet.

**Dates.** Records persist as ISO instants (UTC). Anything that buckets by month or year must format the parsed instant in **local** time (`format(new Date(s.date), 'yyyy-MM')`), never slice the UTC string. Slicing made Stats disagree with the Service log across the midnight boundary and silently drop costs out of the chart window, so the bars stopped summing to the total above them. Do not "fix" this by changing the persistence format: existing rows are instants, and `new Date('2026-01-01')` parses as UTC midnight, which reintroduces the same off-by-one from the other side.

**Haptics have exactly one owner per action.** The reward moment fires from the Service screen only when it is **focused**, and only when a service actually advanced a reminder's anchor (not when the rule was merely edited); it does not fire `haptic.save` because the sheet already did. `SegmentedControl` takes a `hapticFor` override so a caller that owns its own haptic (marking an issue Fixed is a *save*, not a *pick*) does not double-buzz. Before adding a haptic, check who else fires on that path.

**A backup file is untrusted input.** It is a file on somebody's disk that can be truncated, hand-edited, or written by a Garage with columns this one does not have. Every row goes through the coercion in `backup.ts` on the way in, and one that fails is dropped rather than trusted or allowed to abort a whole restore. Do not "simplify" that into a cast.

**Do not build a backup as one string.** `JSON.stringify` over a garage with its photos base64-encoded is tens of megabytes, held twice, on exactly the phones with the longest history to lose. The writer streams a line at a time through a `FileHandle` and the reader streams back. `forEachLine`'s `wants` predicate exists so the pass that counts a file's contents can throw photo lines away byte by byte instead of ever assembling one.

**Every line of a backup is ASCII.** `asciiJson` escapes everything above `0x7e` into JSON's own `\uXXXX` form. That is what makes a byte offset a character offset, so a read chunk can be cut anywhere without splitting a character in half, and it keeps encode and decode to one `charCodeAt` each: Hermes provides no `TextEncoder`, and hand-rolled UTF-8 is a good way to corrupt somebody's Arabic notes. The file is still valid JSON.

**Accessibility.** A pressable `Card` is a single accessibility element in RN, so nested buttons inside it are unreachable unless the card passes `accessible={false}` (documented on the prop). Fullscreen overlays must be real modals: `Portal` takes `modal` and hides the host from assistive tech, because TalkBack has no equivalent of `accessibilityViewIsModal`.

**A sheet may only close itself.** `onDismiss` fires after the sheet has finished sliding away, and by then another may be open. `useSheetsStore` hands each open a `ticket`, `close(ticket)` ignores any but the current one, and `SheetHost` keys by it so two sheets of one kind never share fields. Going back to a bare `close()` makes the second of two quick taps vanish.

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
- **Liquid Glass has not been seen.** The bar's layout, the lens and the older-iOS blur were checked in a browser render of the real components; Apple's own glass, how strong its tint reads and how it answers a touch need an iPhone on iOS 26 or later.
- **Updates over the air started with 2.1.0 (build 9).** The first went to `production` on 29 December 2026 and was confirmed by asking the update server for it the way a phone does. Whether a phone applies it cleanly, and `UpdateReady` in Settings with it, still wants watching on a device. Every build before 9 can never receive one.
- **The ignition hero moved screens.** It was built for sign in and now opens the empty garage, bleeding past the gutter inside an `EmptyState`. The Skia geometry is unchanged and takes its width from `useWindowDimensions`, but it has not been seen in its new container, in either direction.
- **The poster hero has been seen in a browser, not on a phone.** Dark, light, Arabic, long and two-character names, photographs and the opening transition were all rendered there. Where iOS and Android put the baseline of very large type still wants a look: the letters should tuck behind the roof, not float above it.
- **Arabic has been seen in a browser, not on a phone.** The Fuel screen, the section bar and the empty states were rendered through react-native-web in both directions. That settles the copy, the faces and the mirroring logic. It does not settle Fabric: the line heights on Android, and switching language while looking at a screen, still want a device.
- **SDK 58 has not run on a phone.** Types, expo-doctor, the native bundles and a browser render of the main screens are clean, and the libraries under the signature moments all moved (Reanimated 4.1 to 4.7, gesture-handler 2 to 3, Skia 2.2 to 2.14). Try the severity dial, the sheets, the expanding card and the odometer roll by hand first.
- **Photos and backups on SDK 58** go through renamed file calls (`copySync`, `writeSync`, `writeBytesSync`). The backup format was round-tripped against them in Node over an in-memory disk, which proves the calls are the right ones and not that a phone's file system agrees.
- **The native stack transition does not mirror.** `animation: 'slide_from_right'` in the route layouts is physical on both platforms: Android's `rns_slide_in_from_right.xml` is a plain translate and Android does not mirror `fromXDelta`, and `RNSScreenStackAnimator.mm` has no RTL branch. It is left alone on purpose. Flipping only the animation would desynchronize it from the pop gesture, which stays on UIKit's native interactive edge because expo-router derives its navigation direction from `I18nManager.isRTL`, which Garage deliberately never sets. Making both agree needs either native RTL (which costs the restart-free language switch) or an undocumented navigation context override. Neither is worth guessing at without a device.
- **Tab labels have no room to grow.** The longest section name in either language runs about 50pt at 9pt, in a cell that is about 57pt on a 375pt screen. Labels are capped at 1.1x Dynamic Type for that reason and show large on a long press instead (iOS only).
- **iOS pull-to-refresh**: the native `RefreshControl` threshold may not exactly match the 88pt sweep the Skia needle is mapped to, so a refresh can start with the needle slightly short of full sweep. Wants calibration on a real phone.
- **Severity dial**: it takes the sheet's content-panning gesture via a `waitFor` relation. It typechecks and is grounded in gorhom's source, but the feel has not been driven by a finger.
- Deleting the **only** service backing a reminder leaves that rule on its now-stale anchor (accepted tradeoff: the alternative wipes any rule added for work done before the app was, which has no backing record).
