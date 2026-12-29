# ReelBatch Studio · Design guide

## Purpose
Treat the phone as a small video editing desk. Give the clip the largest uninterrupted surface. Make it easy to check the destination and distinguish a preview, a Gallery copy, a handoff and a confirmed publication.

## Palette and materials
Use #101016 for the room, #1C1C26 for tools and #373742 for edges. Use #FAF8FF for text and #BBBACB for secondary information. Reserve #FF986A for import, progress and the active route. Use #CDC3FF for secondary actions and #FFB2B2 for destructive actions. Separate layers with 1px lines. Use a deep soft shadow only behind the viewer. Keep motion artwork inside the demo.

## Type and rhythm
Use bold system sans at 22px for the wordmark and 30–42px for screen titles. Use regular 16px text in editors and 13–14px for status. Use 11–12px monospaced text with tracked capitals for preview labels. Space controls on a 4px grid, with 8px between tools, 16px inside panels and 24px between task groups. Use 10px control corners and an 18px viewer edge.

## Layout and behavior
At 840px and above, place the viewer on the left and the inspector on the right. Below 840px stack them above a persistent bottom dock. Keep touch targets at least 44px high. The default demo uses a family of original contour ribbons. Let the user start and stop it. Show the actual source video in place of the demo after picking a file. Caption text belongs below the preview. Keep the full source file unchanged.

Use distinct labels for Prepare All and Upload All. Show the verified handle and separate reel count before publication. Keep failures visible with a recovery action. When confirmation is uncertain, prevent automatic retry. Keep inactive buttons visibly dimmed, selected tools tinted and keyboard focus outlined.

## Review
Check an empty studio, duplicate filenames, a long multiline description, manual and API routes, cancellation, uncertain outcome and a history filter at 320, 390 and 1280px. Verify the dock does not cover the last control. Use the same visual language in Android and browser builds.
