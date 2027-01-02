# Spotter for iPhone

A small app that shows Spotter full screen and adds what a web page can't do: taps you can feel, a notification when rest
is over while your phone is locked, the iPhone share sheet, and Google sign-in in Apple's own window. Three Swift files,
no outside packages.

- `Spotter/WebScreen.swift`: the screen, and everything the page can ask for (`src/lib/native.js` does the asking).
- `Spotter/Site.swift`: Spotter's files. A copy comes with the app. When the website has a newer version, the app downloads
  what changed, checks every file, and shows "New version ready". If a version doesn't start, it goes back.
- `Spotter/AppDelegate.swift`: opens the window.

## Put it on your iPhone

1. `npm run ios` builds Spotter and copies it into `ios/site` (not saved in the repo).
2. Open `ios/Spotter.xcodeproj` in Xcode.
3. Click Spotter at the top of the list on the left, then Signing & Capabilities, and pick your name under Team.
4. Plug in your iPhone, pick it at the top, and press Run.

With a free Apple ID the app stops opening after 7 days. Press Run again and it's back, with everything still in it. You only
need Xcode when something in this folder changes. Changes to the rest of Spotter arrive by themselves.

Google sign-in only works after `io.github.jordanu307.spotter://signed-in` is on the list in Supabase, under Authentication,
URL Configuration, Redirect URLs.
