# What good looks like in Spotter

Use the parts that fit the job. For a redesign or an audit, go through all six on every screen. These are checks, not a quota.

## 1. Words

- Short, plain, like a friend at the gym. If a page works without a sentence, cut the sentence.
- No lines under things explaining what they do. Keep one only if people would get it wrong without it.
- Say a thing once per screen. A tab called "How to" doesn't need a heading that says "How to do it".
- Buttons say what happens: "Save workout", not "Submit". No commas or numbers in buttons.
- One name for one thing, everywhere. Leaderboard, routine, timelapse, set type, props (never kudos), long head (no comma).
- No pep talk or sales talk on working screens. No "Get started", no "Welcome back".
- Empty pages say what's missing and offer the next step.
- The app never says photos are being taken. It says "timelapse" or "filming".
- No words in all capitals, no small label above a heading, no dashes as decoration.

## 2. Noise

- A box has to mean something. Thick bottom edge: you can press it. Flat: you can only read it. Don't put boxes in boxes. The finished workout page is the exception: each part has its own colored box.
- Separate long pages with a `.band`, space or a thin line before reaching for another card.
- Little pictures (`Art`) help people find a row fast. One per row. None just for decoration.
- Show the exercise, not the person's own face, when every row belongs to them.
- A color means one thing: violet is the main action, green is done, amber is a record, red is delete or recording, and each muscle has its own. Soft tints for backgrounds, never a loud block next to the main button.
- Don't trade a row for a button the same size. Show the fourth exercise instead of "See 1 more".

## 3. Layout

- Each screen has one main job and one filled button for it. Everything else is outlined. Repeated buttons in a list are outlined.
- The filled button can move with the job. In a workout it's Add exercise when empty, then Finish once a set is logged.
- Things that belong together sit together. A control sits next to what it changes.
- The thing people came for is visible without scrolling on a 390 wide phone, and clear of the bottom bar, the rest timer and the number pad.
- Nothing floats over a page. Everything at the bottom stacks with no gaps: the tabs, then the strip for a workout you put away or a new version, then a page's own button. Use `var(--dock)` for where the stack ends, never a number of your own. The rest timer sits on the bottom edge.
- Scrolled to the end, the last button is clear of every bar. Scrolled anywhere, nothing shows behind the phone's clock.
- A full-screen page with its own color calls `usePhoneBar`, so the clock stays readable.
- The bottom bar is always there, except in a live workout and while editing.
- Nothing jumps when it loads, gets picked or gets ticked.
- Names fit. Give a title more room before you let it end in dots.
- Wider screens get a second column or a side menu, not stretched buttons.

## 4. Type and space

- One font, Rubik, in the six sizes `--t1` to `--t6`. Nothing under 15px, except 13px on chart axes and the bottom bar. Boxes you type in are 16px or more, or iPhones zoom in.
- Bold for titles, numbers and buttons. Regular for everything else.
- Same kind of thing, same size, on every page.
- Corners come from `--r-s`, `--r-m`, `--r-l`. Colors come from the variables in `styles.css`, never typed in by hand unless it's a tint with a dark version beside it.
- Numbers that change or line up use `tabular-nums`.
- Space groups things. If a heading sits as close to the box above as to the one it names, it's wrong.

## 5. Using it

- Text contrast of 4.5, or 3 when it's large, in light and dark.
- At least 44 by 44 to tap. Set boxes at 320 wide may be narrower, because the table has to fit.
- You can tell what's tappable without touching it. Nothing depends on hover.
- Logging a set is one tap when the numbers are right, and it never waits for an animation.
- Show what happened right away: a tick, a buzz, a toast. A second tap can't do it twice.
- Ask before deleting, with our own sheet. No browser pop-ups.
- Don't stack a sheet on a sheet when one can change.
- Loading looks like the page that's coming. Never flash "nothing here" while it's still loading.
- Back goes back, and what you typed is still there.
- Respect reduced motion. Keep keyboard focus visible. Every icon button has a name.

## 6. Same everywhere

- Look for the part first: `Sheet`, `Screen`, `.btn`, `.tile`, `.pick`, `.row-btn`, `.seg-chips`, `Art`, `Thumb`, `NumberPad`, `Wheel`, `ask()`. Make a new one only if none fits.
- Two parts doing one job should become one, when that's inside what was asked.
- Every change works in light and dark.
- Icons come from `icons.jsx`, little pictures from `Art.jsx`, exercise pictures from our own 3D figures.
- A chart has to answer a question someone training would ask. One lonely point is a number, not a chart.
- The iPhone app is the same site inside, so check what changes there too: the notch, the home bar, buzzes.
- The website (`about.html`) uses the app's parts and pictures of it. When the app changes, they need new ones.

## Learning from other apps

Work out why something good feels good: what it shows first, how many taps, what it leaves out. Use the reason. Never the look.
