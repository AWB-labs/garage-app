# Garage · Design System

Dark-first, automotive. The concept: **amber light in a warm-black world**. Every dark surface carries a warm undertone so the accent reads as emitted light (a sodium-vapor lamp in a night garage), not as a tint. Light mode is not an inversion; it is a **printed spec sheet**: paper, ink, hairline rules, stamped mono labels.

This file is the source of truth. All values live in `src/theme/tokens.ts`. No hardcoded colors, sizes, or durations anywhere else.

## 1. Color

### Dark ("night garage"), default

| Token | Hex | Role |
|---|---|---|
| `void` | `#0D0C0A` | App background, content on accent fills |
| `carbon` | `#16140F` | Base surface, sheets |
| `graphite` | `#201C15` | Raised cards, inputs |
| `hairline` | `#332D22` | Decorative separators only |
| `strokeInteractive` | `#7A6E58` | Input borders, unselected controls (3.39:1 on graphite) |
| `bone` | `#F5F1E8` | Primary text (15:1 on graphite) |
| `sand` | `#C9C0B0` | Secondary text (9.4:1) |
| `dust` | `#A29883` | Muted text, placeholder (5.9:1) |
| `amber` | `#FFB000` | THE accent. Sodium-vapor. Fills, gauges, active states |
| `glowCore` | `#FFD24D` | Hot core inside Skia glows, pressed-state brighten only |
| `amberDim` | `#8A6A33` | "Upcoming" indicator: a dim lamp |
| `amberDisabled` | `#66512A` | Disabled accent |
| `redline` | `#FF4438` | Overdue, critical, destructive (4.95:1 on graphite) |
| `phosphor` | `#7BD88F` | Success, resolved, reward moments (9.7:1) |

Rules:
- Content on `amber`/`glowCore` fills is **always `void`**, never white (10.7:1).
- Pressed amber **brightens** to `glowCore` with a glow bloom; light emits more when touched, never less. Disabled dims to `amberDisabled`.
- Reminder escalation is one bulb brightening: `amberDim` (Upcoming) → `amber` (Due soon) → `redline` (Overdue).
- The reward pulse is `phosphor`, matching "resolved". Amber never signals success.
- Status is never color-only: state pills always carry a glyph + label (dot = Upcoming, clock = Due soon, triangle = Overdue).
- There is no info-blue. Mileage/info events use the neutral ramp with outlined glyphs.
- Glows are layered Skia blur (wide soft pass + tight `glowCore` pass), never a plain opacity fade.

### Light ("spec sheet")

| Token | Hex | Role |
|---|---|---|
| `paper` | `#FAF7F2` | Background |
| `card` | `#FFFFFF` | Raised cards |
| `surface2` | `#F1EDE6` | Inset surfaces, inputs |
| `hairline` | `#E4DCCE` | Decorative rules |
| `strokeInteractive` | `#8E8267` | Functional borders (3.8:1 on card) |
| `ink` | `#171410` | Primary text |
| `inkSecondary` | `#57503F` | Secondary text |
| `inkMuted` | `#6E6558` | Muted text (5.4:1) |
| `amberInk` | `#8A5A00` | Accent as text/icon/stroke (5.6:1) |
| `readyInk` | `#177A45` | Success text/icon (5.0:1) |
| `redlineInk` | `#C21F14` | Danger text/icon (5.6:1) |

- `amber #FFB000` survives in light mode **only as a fill** with `ink` content (10:1); any accent text/icon/stroke uses `amberInk`.
- Glows become soft tinted rings/shadows. Grain becomes faint paper noise.
- Semantic aliases (`accent`, `accentText`, `danger`, `success`, `statusUpcoming/DueSoon/Overdue`) resolve per scheme so components never branch on scheme.

## 2. Type

| Face | Package | Use |
|---|---|---|
| **Big Shoulders** 600/700 | `@expo-google-fonts/big-shoulders-display` | Display: screen titles, car names, section headers, score numerals. Condensed editorial poster energy |
| **Instrument Sans** 400/500/600 | `@expo-google-fonts/instrument-sans` | Body: everything readable |
| **Chivo Mono** 400/500 | `@expo-google-fonts/chivo-mono` | Machined numerals: odometer digits, gauge readouts, stamped uppercase labels, timeline km ticks |

Roles (size/line-height, face, weight):

- `displayXL` 40/44 BigShoulders 700 · screen heroes. The dashboard poster is the one place display type goes larger, and it is fitted to the screen rather than set (see 6.13)
- `displayL` 28/32 BigShoulders 700 · section titles
- `title` 20/26 BigShoulders 600 · card titles
- `body` 16/23 Instrument 400 (500 medium, 600 semibold)
- `small` 14/20 Instrument 400/500
- `caption` 12/16 Instrument 400
- `label` 11/14 ChivoMono 500, UPPERCASE, +5% tracking · overlines, pills, gauge readouts. Never uppercase below 11
- `numHero` 64 ChivoMono 500, per-digit cells · dashboard odometer
- `numL` 32 ChivoMono 500 · card-level stats
- `numM` 24 ChivoMono 400 · row-level numerals

### Arabic

None of the three Latin faces carry Arabic glyphs, so Arabic on them falls back to the system font and the design stops being the design. The same roles are set in a second scale, `arabicType`:

| Face | Package | Takes |
|---|---|---|
| **Cairo** 600/700 | `@expo-google-fonts/cairo` | `displayXL`, `displayL`, `title`. Geometric and slightly condensed: the nearest Arabic energy to Big Shoulders |
| **IBM Plex Sans Arabic** 400/500/600 | `@expo-google-fonts/ibm-plex-sans-arabic` | `body`, `small`, `caption`, `label`. A near sibling of Instrument Sans, with exactly the three weights in use |
| **Chivo Mono** 400/500 | unchanged | every numeral role, in both languages |

Two things change beyond the family, and both are load bearing:

- **Line heights go up about 15%.** Arabic carries dots below the baseline and hamzas above it; at the Latin line heights the diacritics clip on Android.
- **`label` loses its letter spacing and its uppercase transform.** Arabic is cursive. Tracking is inserted between glyphs and prises apart letters that are required to join, and there is no upper case to transform to. An inline `letterSpacing` on a label overrides this back, so do not add one.

**Numerals are Western in both languages** (`0-9`, not `٠-٩`). It is what Egypt and the Gulf write in app interfaces, and it is what keeps Chivo Mono, the odometer's per-digit strips, and every gauge readout exactly as specified above. `Intl.NumberFormat` is pinned to `en-US` for grouping so an Arabic locale cannot quietly substitute Arabic-Indic digits into a face that has no glyphs for them.

## 3. Space, radius, hit targets

- Space scale: `2, 4, 8, 12, 16, 20, 24, 32, 48, 64` (`space.xs2 … space.xl3`)
- Radii: `xs 8, sm 12, md 16, lg 22, xl 30, pill 999`
- Touch targets ≥ 44pt always. Radial FAB actions are 56pt with ≥8pt arc clearance.
- Depth: layered warm surfaces + hairlines + grain, not shadows.
- **Glass is for floating chrome only**, and today that is one thing: the section bar. Never a card, never a sheet, never two panes stacked. `GlassSurface` picks the material: Apple's Liquid Glass on iOS 26 and up, the system chrome blur on older iOS, a near-solid warm pane on Android. Always tinted with `glassTint`, so it reads as smoked glass in a warm room rather than as system gray, and always told the scheme, because Garage's theme setting is not the phone's.

## 4. Layout language (editorial rules)

- Dashboard hero is a **poster**: the model name as large as the screen allows, the car standing in front of it. Under it the odometer numeral oversized (`numHero` 64), left-aligned, allowed to run toward the edge; unit set small, baseline-aligned.
- The car is named once in type you read (the header) and once in type you look at (the poster). Year and make go on the line below, never the full name a third time.
- Section headers are editorial: a `label` mono overline + `displayL` header sitting on a full-width hairline.
- Never two identical card widths adjacent on the dashboard.
- One full-bleed moment per screen (hero, chart, timeline rail).
- Stats mixes one oversized numeral against small supporting rows, never a uniform tile grid.
- Graphite cards carry 2 to 3% Skia fractal-noise grain.

### Direction

Arabic mirrors the layout. One `direction` style on the root view hands it to Yoga, and every row, edge and logical inset below resolves against it. Nothing in the app calls `I18nManager.forceRTL`, so changing language is a re-render and never a restart.

The design consequence is a single rule: **layout is written in start and end, never in left and right.** Composition that carries reading order mirrors; instruments do not.

- **Mirrors**: the timeline rail (it sits beside the content column), the ignition car and its beam (the light has to run away from the content), the spend chart's month order (time runs start to end), the drawn silhouette, the FAB bloom, the expanding card, and every chevron that points into a detail.
- **Does not mirror**: the health gauge, the fuel gauge, the refresh gauge, the severity dial, and the odometer. A gauge is an instrument, its sweep and its redline sector are not language, and numerals run left to right in Arabic too. Only their surrounding boxes move.

### The section bar

Six sections: Dashboard, Timeline, Fuel, Issues, Notes, Stats. The bar floats 12pt in from the edges and content scrolls underneath it, so every section pads its end by `useTabBarClearance()`. The live section carries an amber lens (`glow`) that slides between fixed cells on two springs: the leading edge leaves first, the trailing edge catches up, and the gap between them is the stretch. It arrives and stops, no overshoot. Labels hold their size and show large on a long press, the way the system bar does.

**Service and My car have no tab.** Six is already the most the bar can label. Both open from one card on the dashboard, both are pushed screens with a back control, and Service also opens from Next up.

## 5. Iconography (bespoke, no icon libraries)

All icons are authored in-house in `src/components/ui/Icon.tsx` via react-native-svg:
- 24 grid, 1.5px stroke, round joins, **squared terminals with 45° cut ends** echoing gauge ticks.
- Active states may fill; default is stroked.
- Timeline node glyphs derive from the same grammar: wrench (service), severity triangle (issue), outline dot (note), odometer tick (mileage).

## 6. Signature moments (locked implementation approach)

1. **Odometer roll**: per-digit 0-9 strips, Reanimated springs on translateY with slight overshoot. ONE haptic on settle (at most 3 rhythmic ticks 60ms apart), routed through a single `runOnJS`. One shared glow canvas behind the whole digit row (pre-blurred radial), never per-digit blurs.
2. **Health gauge** (not an Apple ring): 240° sweep opening at the bottom, 40 minor + 8 major hairline ticks, permanent redline sector on the last 15%, thin Skia needle that overshoots and settles on a spring, score numeral in display face beneath the pivot. Color-lerp only the needle + active sweep (phosphor → amber → redline); ticks stay neutral.
3. **Living timeline**: ONE absolutely positioned Skia canvas renders the rail behind the FlashList, driven by a scroll shared value passed directly as a Skia prop. The rail is odometer tape: minor mileage ticks, occasional printed km values in mono caption. Entries settle with staggered springs; node glyphs are memoized SVG, never per-cell canvases. `getItemType` per event type. Each entry closes with a hairline divider on the content column only, so the rule never cuts across the rail, and entries that open a detail carry a right chevron. Mileage updates are not tappable and carry none.
4. **Expanding card**: detail screens are REAL expo-router routes. On press: `measureInWindow` the card, mount a clone in the root portal host, `router.push` with `animation: 'none'`, crossfade the clone out when the detail lays out. The clone lands on `posterStage()`, the box the poster itself uses, and loses the card's backing on the way, so the lettering rises behind a car that is already standing there. BackHandler collapses the clone then `router.back()`. One transition-progress shared value makes it interruptible. Reduce motion: skip the clone, plain fade.
5. **Sheets**: `@gorhom/bottom-sheet` v5, one `BottomSheetModalProvider` at root, `BottomSheetTextInput` for every input, `keyboardBehavior: 'extend'`, `keyboardBlurBehavior: 'restore'`, `android_keyboardInputMode: 'adjustResize'`, fixed snap points on keyboarded sheets, hardware back dismisses top sheet first.
6. **Severity gauge**: whole dial face is the pan surface + three ≥44pt tappable detent zones. Detent index latched in a shared value; haptic fires only on detent change. Needle springs to nearest detent on release. Exposed as an adjustable accessibility element (increment/decrement = detents). Gauge blocks the sheet's content-panning gesture.
7. **Radial FAB**: backdrop dim + 5 bloom actions (56pt, mono-caps labels) rendered in the root portal host as a fullscreen layer (Android clips child touches outside parent bounds). Actions bloom along a tachometer arc with tick marks between them; one open-progress shared value drives staggered springs; tap-dim-to-dismiss.
8. **Pull-to-refresh**, platform split decided up front: Android uses a tinted `RefreshControl` (amber on graphite). iOS derives pull distance from negative `contentOffset.y` via `useAnimatedScrollHandler` feeding a Skia gauge needle above the header. No extra pan gestures near lists, ever.
9. **Reward moment**: clearing an overdue service pulses a `phosphor` glow from the row + success haptic; the health gauge needle re-springs to the new score.
10. **Ignition** (first run, on the empty garage): the drawn car stands left of centre on its odometer tape, and its headlight comes up as the screen arrives. ONE Skia canvas behind the SVG car holds the whole light: a dipped beam (linear gradient wedge from the lamp, landing on the ground line, running off the right edge) and a radial lamp glow. Gradient stops are built with `Skia.Color` from theme hexes, never written as `rgba()` strings, because colour strings reach native unparsed. The lamp radius carries a `bloom` overshoot so the filament swells and settles; opacity cannot, it would clip. A restore in flight lifts the light to 1.3 and back, so waiting reads as the engine being asked for something. It was built for the sign in screen, which no longer exists; the empty garage is the same moment by a different name, and it is the only empty state that gets a drawing instead of a glyph ring. Car geometry is 58% of width, left aligned: centred, the beam has nowhere to go. Light theme halves the intensity, because a glowing headlight on a printed spec sheet is a lie.

11. **Fuel gauge**: the health gauge's grammar on a half circle. 180° sweep, hairline ticks, a thin needle that springs in, the average in the display face under the pivot. Needle and sweep are amber at every reading and never lerp toward `redline`: thirst is a fault in a hatchback and normal in a truck, and the dial does not know which it is looking at. Full scale steps 20, 30, 50 km per liter so the needle is never pinned. Before a second full tank there is no reading, so the needle rests unlit and the copy says what it is waiting for.

12. **My car hero**: the car and its engine side by side in one pool of amber light, a single Skia radial gradient that reaches zero inside its canvas, so it never shows an edge. A cutout stands on the page with no frame around it; a photograph gets rounded corners. With no engine photo its place is a dashed slot, because an empty space there reads as something that failed to load.

13. **Poster** (dashboard hero): the model name behind the car, in `accentText`, fading into the page toward its feet so the roof reads against it. A picture meets the letters one of three ways. A **cutout** covers their feet, over a pool of amber light and its own shadow. A **photograph** runs the width of the screen with the letters rising from behind its top edge, fades into the page below, and gets no pool, because it brought its own light. The **drawn car** is an outline you could read letters through, so it stands clear underneath them. All of them stand on odometer tape. The lettering is measured once and scaled to fit, by cap height, with room kept for a hamza or an accent; a model of one or two characters takes the make with it ("BMW X5"). It is hidden from assistive tech, which gets the car instead. The one authored motion is the name coming up from behind the car on `settle`, no overshoot.

## 7. Motion policy

- All animation on the UI thread (Reanimated worklets, Skia props from shared values). No JS-thread layout animation.
- Springs for anything touched or interruptible; fixed durations only for fades under 200ms.
- Standard springs: `snappy {damping 22, stiffness 190}`, `settle {damping 15, stiffness 100}`, `bloom {damping 15, stiffness 115}`, and `sheet {damping 19, stiffness 110}` for bottom sheets alone. All four are calm: 1.5, 3, 5 and 0% overshoot. A sheet has its own because overshoot grows with distance, and it travels the whole screen.
- Haptics punctuate meaning: save (`success` notification), destructive confirm (`warning`), detents and pickers (`selection`), odometer settle (single `light` impact). Never on scroll.
- **Reduce-motion fallback table** (enforced centrally via `useReducedMotion` in `src/theme/motion.ts`):
  - Odometer: set final digits with a single crossfade, no tick haptics
  - Health gauge: render final arc + numeral instantly
  - Timeline: rail fully drawn, entries appear unstaggered
  - Sheets: short non-spring translate
  - Severity gauge: snaps to detents without overshoot (drag itself remains, it is direct manipulation)
  - Radial FAB: actions fade in place
  - Fuel gauge: final reading at once
  - Poster: the lettering fades in where it stands
  - Section bar: the lens moves on a short fade-length timing, no stretch
  - Pull-to-refresh: plain tinted RefreshControl on both platforms
  - Expanding card: plain fade push
  - Reward: static phosphor highlight + success haptic
  - Ignition: headlight already lit at full, no swell, no surge while signing in
- Screen entrances are choreographed: staggered 40 to 60ms per element group, springs, once per mount. Entrance and layout springs are **overshoot-clamped**: content arrives and stops, it never bounces past its resting place. Overshoot is reserved for the deliberate moments (odometer, gauge needle, FAB bloom).
- Loading = skeletons matching final layout. Empty states are designed, with a Skia/SVG drawing and one clear action.

## 8. Vocabulary (use these exact words everywhere)

- The section is **Service** ("Log service", "Service history", "Service reminders"). The route may be `/maintenance` but no user-facing string says maintenance.
- Reminder states: exactly `Upcoming`, `Due soon`, `Overdue`.
- Issue severities: exactly `Low`, `Medium`, `Critical`. Statuses: `Open`, `Monitoring`, `Fixed`.
- One visit to the pump is a **fuel-up**, never a fill-up: the sheet asks whether the tank was filled to the top, and a fill-up that did not fill it argues with itself. A tank is **full** or it is not. Distance per liter leads, liters per 100 follows.
- On My car an interval is a **rule** ("Every 10,000 km or 6 months, whichever comes first"), which is how an owner says it. In Service the same row is a **reminder**. Both show the same state in the same pill. The fluid is **Engine oil**, the job is **Oil change**.
- Actions are verbs: "Log service", "Log fuel-up", "Update mileage", "Report issue", "Add note", "Add car".
- Errors say what happened and how to fix it: "Couldn't save. Add a title first."
- Numerals: mileage always grouped ("48,250 km"), money in the chosen currency ("EGP 1,450").
- Punctuation: no em or en dashes anywhere (UI copy, docs, code comments). Use commas, colons, periods, middots.
- Backup copy keeps the two mechanisms apart, because somebody will trust the wrong one. iCloud is **the phone's backup**, automatic, and never called sync: nothing syncs. The file is **a backup**, something you save and hold. The word **Restore** is reserved for reading one back, and it always says what it replaces before it says what it brings.
- The restore confirmation is the one destructive dialog that is not about a single record. It states the loss first ("Everything now in Garage on this phone is replaced"), then the gain, then the button, which is `Replace garage` and never "OK".

### Arabic

The Arabic vocabulary is fixed in `src/i18n/strings/domain.ts`, which is the glossary and is authoritative the way this section is for English. Same rules apply: exact words, no synonyms, no dashes of either width, plain active voice.

Arabic punctuation is Arabic: `،` `؟` `؛`, never the Latin shapes. Tanween alif takes the fathatan before the alif (`أولًا`). A proclitic never stands alone between spaces (`لـ{email}`, not `لـ {email}`).

Two glossary entries look like they break the English rules above and do not:

- **Service is `الصيانة`.** The English rule exists to keep the clinical word "Maintenance" out of the interface. In Arabic صيانة *is* the everyday word, the one said at the garage counter, while خدمة reads as customer service. Following the rule's letter would break its purpose.
- **Garage is `الجراج`**, the word people use, not the formal المرآب. The product name stays "Garage" wherever it names the app.

A fuel-up is `تعبئة` and a full tank is `خزان ممتلئ`, never swapped. Grades read `بنزين 92`, the way they are asked for at the pump.

Plurals are the other place Arabic is not English with different words. Every counted string carries all six CLDR forms, because Arabic has a real dual, 3 to 10 takes a different ending from 11 to 99, and zero is phrased as a negation rather than as a count. The dictionary's types require all six.

## 9. Architecture map

```
src/
  app/                    expo-router routes
    _layout.tsx           fonts, theme, providers, portal host, sheet host
    index.tsx             redirect: garage or active car dashboard
    garage.tsx            car switcher (hero cards)
    settings.tsx          theme, units, currency, backup and restore, PDF export
    car/[id]/_layout.tsx  custom section tab bar
    car/[id]/index.tsx    dashboard
    car/[id]/timeline.tsx
    car/[id]/fuel.tsx
    car/[id]/maintenance.tsx  Service, pushed from the dashboard, not a tab
    car/[id]/my-car.tsx       My car, the same
    car/[id]/issues.tsx / issue/[issueId].tsx
    car/[id]/notes.tsx
    car/[id]/stats.tsx
  theme/                  tokens, ThemeProvider, motion, haptics
  db/                     sqlite (async API, WAL, user_version migrations), DAOs
  stores/                 zustand: hydrate once at startup, write-through mutations
  components/ui/          AppText, Screen, Card, Button, Pill, Icon, Skeleton, EmptyState, SectionHeader, GrainOverlay, GlassSurface
  components/signature/   Odometer, HealthGauge, FuelGauge, TimelineRail, SeverityDial, RadialFab, RefreshGauge, ExpandingCard
  components/sheets/      one sheet per entity, sheet-manager store
  lib/                    derived logic: reminder status, health score, fuel consumption, timeline merge, stats, format, photos, the backup file
```

Data flow: SQLite is the source of truth → zustand hydrates once behind the splash → mutations write through DAOs then update the store in memory. No queries in components or `renderItem`.

**No screen ever awaits the network**: no account, no server, no sync. The update check runs behind the app and never holds up a launch. There are no loading spinners on data. The two places a spinner is honest are writing a backup and restoring one, which read and write real files and say how far along they are rather than spinning in silence.
