# Checking it, and telling Jordan

Tests passing doesn't mean it looks right. Open the pictures.

## 1. What to check

| Size | Widths | States |
| --- | --- | --- |
| **Touch-up** | the one you changed | the one you changed |
| **Polish** | 390 and 320, light and dark, 1440 if the page differs there | every one you touched |
| **Redesign** and **audit** | 320, 390, 768, 1024, 1280, 1440, light and dark | all that apply |

## 2. Before and after

```text
npm run build
npx vite preview --port 4173 --strictPort        (leave it running)
AUDIT_DIR=/tmp/before python tests/browser/design_audit.py 390
...make the change, build again...
AUDIT_DIR=/tmp/after  python tests/browser/design_audit.py 390
```

`design_audit.py` opens every screen with the sample data, takes its picture and lists what it can measure: pale or tiny text, small tap targets, cut-off or spilling words, pages too wide, unnamed buttons, commas in buttons, more than one main button. Add `dark`, `tall` (whole page in one picture), widths, or `only=home,live`. Add a line to `screens()` when you add a page.

`python tests/browser/overlap_test.py` has to say "Nothing overlaps". It opens every page on an iPhone shape with its notch and home bar, as usual, with a workout put away, and with "New version ready" showing. Look at any new bar, strip or sheet in all three.

`design_audit.py` finds candidates, not verdicts. Day buttons at 320 and set boxes at 320 are known and fine.

- Same sample data, width and theme for both pictures.
- Sample data only (`?demo`). Never a real person's workouts, name or photos.
- Look at every After picture at full size. Your own change is the likeliest thing to be broken.
- Stop only the servers you started.

## 3. It still works

- Try every button, box and menu you touched, and Back.
- Look at empty, full, loading, broken and disabled.
- Keyboard, visible focus, names on icon buttons, contrast, reduced motion.
- Find everything that uses a shared part you changed (`grep -rn`).
- Delete the styles and code your change left behind. Report older leftovers instead of deleting them.
- `npm test`, `npm run build`, and the browser tests for the screens you touched.
- Swift can't be built here. If `ios/Spotter` changed, say that Jordan has to press Run in Xcode.

## 4. Be honest

- Nobody else reviewed it? Say "I checked it myself". Never make up a score.
- Couldn't check something? Say what and why.

## 5. What to tell Jordan

Short, plain words, the result first.

- **Touch-up:** what changed and why.
- **Polish:** before and after pictures, what changed and why, what you checked, anything left.
- **Redesign or audit:** the biggest problems first and what each does to the person using it, what you fixed, what you'd like to change but need a yes for, pictures, what you checked, what's left. Keep a table of every screen (looked at, fixed, left) so none gets skipped.

For each thing that matters: what was wrong, what it did to people, what changed, how you know it's better.

After it's published, send the links with a new `?v=` number. Before that, ask, and say what gets published.
