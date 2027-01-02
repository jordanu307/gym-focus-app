---
name: design
description: How to change or review anything people see in Spotter, on the phone, the iPhone app or the website. Read it first for any request about looks, layout, wording, spacing, buttons, pages or "make this better". Picks the size of the job, says when Jordan has to approve first, and how to prove the result. Not for database or math-only work.
---

# Designing Spotter

Spotter is used in a gym: one hand, sweaty thumb, phone at arm's length, 90 seconds between sets. Every screen has one job. Make that job obvious, quick and hard to get wrong, and keep everything that already works.

Every change needs a reason you can say in one sentence: easier to use, easier to read, or easier to look after. "Looks nicer" isn't one.

## 1. Pick the size first

Use the smallest one that does what was asked.

| Size | When | Read | Ask Jordan first? |
| --- | --- | --- | --- |
| **Touch-up** | One word, color or size, nothing moves | the matching part of [standards](references/standards.md) | No |
| **Polish** (usual) | Make a screen better, same layout | [standards](references/standards.md), [verify](references/verify.md) | No, for small fixes with a clear reason |
| **Redesign** | A new screen, or anything structural | all three files | **Yes, with pictures, before any app code** |
| **Audit** | Look over several screens or the whole app | [standards](references/standards.md), [verify](references/verify.md) | Yes, before anything structural |

**Structural** means any of these:
- changes the tabs, the order of steps, where things live, or how a page is laid out
- moves, joins, hides or removes a feature
- visibly changes a shared part on screens nobody asked about

Asked for a review only? Report, don't edit. Asked for ideas or mockups? Draw them and wait. If polish turns structural halfway, finish the safe part, stop, and show the rest.

**Nothing gets pushed for publishing until it passes this guide.** That's Jordan's rule, for every feature and every AI, not only for design work: sections 1 to 6 of the standards, `design_audit.py` and `overlap_test.py`. Put the result in the pull request under "Design check".

Merging to `main` publishes the live site, so that always needs Jordan's clear yes, whatever the size.

## 2. Write a short brief (skip for a touch-up)

```text
Size:            polish / redesign / audit, and may I edit?
Screens:         which ones, which files
Who and why:     what the person is trying to do there
Main button:     the one thing this screen is for
Problems seen:   each tied to a picture or a line of code
Not changing:
How I'll check:  widths, light and dark, states
```

## 3. The steps

1. **Look.** Read the code, the styles and AGENTS.md. Take real Before pictures with `tests/browser/design_audit.py`. Never make up a Before.
2. **Name the problems.** Use the standards. Only real ones. An empty list is a fine answer.
3. **For a redesign,** follow [redesign](references/redesign.md) and stop for a yes.
4. **Change a little at a time.** Reuse the parts that exist. Fix a shared part at its source only if it causes this problem, and check every screen that uses it.
5. **Take something away.** Go over it once more and cut whatever doesn't earn its space.
6. **Prove it.** Follow [verify](references/verify.md). Open the pictures and look at them.

## 4. When advice disagrees

1. What Jordan asked for just now
2. AGENTS.md, then the colors and sizes in `src/styles.css` and `src/system.css`
3. This guide
4. Any other design advice or skill

Jordan likes bold, readable text and Spotter's colorful little pictures. General advice to use less bold or less color doesn't override that.

## 5. Never

- Redesign things nobody asked about, or change things to look busy.
- Remove something useful to make a page look simpler.
- Make it harder to read, tap or use with a screen reader because it looks better.
- Add a package, font, gradient, animation or decoration to look fancy. Nothing loads from other sites.
- Swap real numbers for made-up ones, or make up reviews, ratings or users.
- Break logging, records, grades, accounts, privacy rules or the database. Design work doesn't touch `supabase/`.
- Copy another app's look, pictures, characters or words.
- Change the iPhone app's id or the `spotter://localhost` address. People's workouts are saved under them.
- Publish exact formulas. Say what goes into a score, never the numbers.
- Say something looks right without having looked at it.

## 6. Last look

On every screen you touched:
- Does everything on it earn its place?
- Can you tell what to do within two seconds, without scrolling or reading instructions?
- Could someone use it mid-set with one thumb?
- Does it look like somebody decided it, or like a template?

If any answer is no, fix it if it's small, or say so plainly.
