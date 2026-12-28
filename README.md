# ReelBatch Queue

Arrange local video clips in a browser and export an ordered JSON manifest. This is a separate web companion to the Android project.

## Run locally

Open index.html in a modern browser. Keep the JavaScript and CSS files in the same directory. For consistent storage, serve the folder with `python -m http.server 8000 --bind 127.0.0.1` and visit http://127.0.0.1:8000/. No package installation or account is required.

## Try it

Load the sample list and move the workshop tour down. Export the list and inspect the first filename. To preview a real clip, clear the sample list and choose a video from your device.

![Example screen](preview.png)

## Limits and privacy

The sample entries are names only. Playback depends on browser codec support. Refreshing discards the queue. Exports include filenames, positions, optional captions and screening times. Review filenames before sharing. Video merging is outside the scope of this tool.

## Development

Run `node test.js` with Node.js 20 or newer. The checks use built-in assertions. Keep calculations and transformations in core.js and DOM handling in app.js. For a bug report include a minimal fictional example, the browser version, the expected result and what appeared. Please leave private data out of issues.

## Screening plan

Adapted from the original ReelBatch scheduling logic. Set a local start and a gap in minutes to preview the plan. Times export in UTC. Restore the JSON, then select videos again to match by filename in list order. Check duplicate filenames carefully. This app does not post or schedule anything online. The private account backend stays separate.

## Captions

Write up to 500 characters per clip. Captions follow a clip when you change its position and travel with the exported playlist. Check captions for private information before sharing.

## Optional Android project

Open the android directory in Android Studio with JDK 17, Gradle 8.9 and Android SDK 35. Keep the parent folder intact. The Gradle build copies the four web assets from the parent directory. With Gradle installed, run `gradle -p android assembleDebug` from this project root. A Gradle wrapper is not included.

The adapted Kotlin WebView shell uses the system document picker for videos and JSON files. It saves a playlist through the Android document dialog and does not need Internet permission. No social media backend, account tokens or earlier repository history are included. Before release, test choosing multiple clips, cancelling a picker, restoring JSON and saving on a physical device. Android may discard an unsaved queue if it recreates the activity.

## Reviewing a batch

Preview a linked clip to check its duration, resolution and orientation. Enable continuous play to advance to the next linked video. For four or more entries, Move to jumps straight to a numbered position. Only local files selected by the user get a playable URL.

## Scenario checks

Run `node verify.js` for 1,000 deterministic cases. The included workflow runs both test files.
