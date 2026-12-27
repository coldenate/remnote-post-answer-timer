# Post-Answer Timer

[![Install from the RemNote marketplace](https://raw.githubusercontent.com/coldenate/remnote-post-answer-timer/main/.github/badges/remnote.svg)](https://www.remnote.com/plugins/remnote-post-answer-timer) [![GitHub release v1.1.0](https://raw.githubusercontent.com/coldenate/remnote-post-answer-timer/main/.github/badges/v1.1.0.svg)](https://github.com/coldenate/remnote-post-answer-timer/releases/tag/v1.1.0)

See how long recall took **after you grade a flashcard**. A small badge appears below the practice toolbar while you move on to the next question. There’s no countdown while you think.

[Install from the RemNote marketplace](https://www.remnote.com/plugins/remnote-post-answer-timer) or search for **Post-Answer Timer** in **Settings → Plugins**.

![RemNote Guest shows Last card · 7.0 s below the Ocean Currents toolbar. The next card asks what salinity is.](public/screenshot.png)

The **7.0 s** belongs to the previous card. You can spend extra time reading its answer and choosing a grade without increasing the result.

## Try a card

1. Enable the plugin before opening a practice queue in RemNote on desktop or web.
2. Think of your answer, then reveal it. The timer measures from the card’s load event to its first matching reveal.
3. Grade as usual. **Last card** shows the elapsed time rounded to a tenth of a second. A new grade replaces the previous result. Skipping a card produces no new measurement.

Keep using your usual shortcuts. The plugin adds no commands or key bindings.

## Adjust the badge

Open **Settings → Plugin Settings → Post-Answer Timer**. Set **Badge duration (seconds)** to `6` for a longer look, or `3.5` to restore the default. Changes apply to the next result.

The display period starts at grading. A busy queue may leave less time to read the badge. It disappears automatically and there is no history to replay.

- Enter a number from **0.5 to 30** using a decimal point and no units. Durations round to the nearest millisecond. Values outside the range use the nearest limit.
- Blank or invalid entries such as `3s` and `2,5` use 3.5 seconds, even if the original text stays visible. If RemNote can’t read a change, the last loaded duration stays in effect. Edit the setting to retry.

## Missing or unexpected results

- **No badge?** Exit practice and start a single desktop or web queue again. Mobile and embedded article practice aren’t supported.
- **Skipped or repeated card?** Checkpoints, missing card identifiers, missing reveals and hidden-tab interruptions can suppress results. Revisiting a pending card or repeating one within 15 seconds of completion can do the same. Undo cannot retract a time you already saw.
- **Different from a stopwatch?** The timer uses RemNote events. A window switch can count if the tab stays visible. Recall must finish within ten minutes and the completion event must arrive within 15 seconds of reveal. A burst beyond 32 tracked IDs pauses measurement for 15 seconds.
- **Studying offline?** The badge reports elapsed time only. Check RemNote for grade and sync status.

## Privacy and removal

The sandbox uses **FocusedSubtree · Read** for queue events, the widget and plugin communication. RemNote manages your duration setting. Card IDs and timestamps are temporary and stay in memory. The timer ignores answer text, never queries notes, changes no schedules and sends no study data to a third party.

Exit practice to clear the result. Disable or remove the plugin in **Settings → Plugins**.

## Support and license

[Report an issue](https://github.com/coldenate/remnote-post-answer-timer/issues) · [Version history](https://github.com/coldenate/remnote-post-answer-timer/blob/main/CHANGELOG.md)

Copyright © 2026 coldenate. This plugin is available under the [MIT License](LICENSE.txt). Bundled dependencies retain their own licenses. See the [third-party notices](THIRD_PARTY_NOTICES.txt).
