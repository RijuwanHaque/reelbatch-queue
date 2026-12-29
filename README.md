# ReelBatch Studio 2.6

Android test build, package com.reelbatch.studio, version 8. Export any unsaved playlist before updating. Android 8+ supports the editor. Gallery preparation requires Android 10+. The app does not include an Instagram password form or production OAuth login.

## Personal or professional using Instagram

1. Switch to the right profile inside Instagram. Tap + Videos in Studio and select several clips. Each entry represents a separate Reel.
2. Enter a description. Apply it to all pending clips if desired, then edit individual descriptions. The original video stays unchanged.
3. Tap Manage reels → Queue → Prepare All. Confirm saving persistent copies in Movies/ReelBatch. They can sync to gallery backups. The app reuses prepared copies during this session. Ensure there is enough storage. Stopping leaves completed copies on your device.
4. Use Share to Instagram on a clip. If the composer opens empty, choose Reel and pick that copy from the ReelBatch album manually. Paste the description. Confirm the post in Instagram, then return to mark posted. An Android share handoff is not proof of a published Reel.
5. Repeat for each clip. Personal accounts cannot use unattended Meta content publishing.

## Professional accounts using Facebook Login

Use an Instagram Creator or Business account linked to a Facebook Page. You need your own authorized Meta app and scoped Facebook Graph user access token for that account. Permissions include instagram_basic, instagram_content_publish, pages_read_engagement and pages_show_list. External users may require Meta review. See https://www.postman.com/meta/instagram/collection/6yqw8pt/instagram-api and https://developers.facebook.com/tools/explorer/ for approved testing. Never share credentials in chat or enter a password in this app.

1. Select Posting → Creator / Business · Meta API → Connect Meta account. Enter the token in the native dialog. Leave ID empty to discover profiles from the first 100 managed Pages or supply your professional Instagram numeric ID. Verify the handle before proceeding. Profile lookup alone does not prove publishing permission. Tokens are held in memory only.
2. Queue → Upload All. Check the account and count before confirming. Each new linked clip gets its own container, transfer, status checks and publication. No public hosting is required. For timed starts use Queue tools → Import or set times, choose a future local time and whole minute gap, then Schedule pending reels.
3. Keep Studio open and powered. Processing time can delay later clips. A missed scheduled start over one minute late or a hidden app detected between jobs stops pending work. Stopping the remaining jobs leaves the current job running. There is no background service.
4. One network retry is allowed before the publication request. A confirmed transfer failure can be retried from Queue. Token or permission errors stop pending work. An uncertain publication result stops the batch and is excluded from retry. Check Instagram yourself before resetting it. No automatic retry is made for an ambiguous publish.
5. History stores up to 100 results locally, including names, account labels, timestamps, status and returned IDs where available. Clear History removes only this log. Active jobs, selected media links and unsaved drafts do not survive restart. Export your playlist for later use. An imported playlist does not contain posted status. Check History before starting a new batch.

## Verification

Run node test.js and node verify.js. Set CHROME to a Chromium executable and install Python Playwright before running check_ui.py, check_batch.py and check_recovery.py. These use a mock Android bridge. GraphMock.kt tests the network protocol with a mock HTTPS transport and org.json on the JVM. Live Instagram publishing, Android Gallery and sharing on real devices remain unverified.

Build from android/ with Android SDK 35, JDK 17 and Gradle 8.9 using gradle :app:assembleDebug. Supply your own signing key. Web assets are synced from the parent. The browser version provides local editing only.

## Studio batch review in 2.6

Select videos together, tap Review for batch posting, choose Separate or Same for all, and verify the handle and the listed files. Only new linked videos are listed. Connect Meta uses the Facebook Graph setup above. The app does not publish during connection. To customize a shared description, save edits and reopen Review in Separate mode. Publish all asks for a single confirmation and processes videos sequentially. An interruption after the publish request triggers a read-only status check. A confirmed container is reported as such. Unknown results stop the batch. Do not manually repost until checked.

check_review.py exercises three description modes and confirmation cancellation. PublishTest.kt exercises the real Graph client with simulated HTTPS responses, including a lost publish response. Neither test accesses a live Instagram account.
