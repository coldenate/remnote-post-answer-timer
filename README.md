![A white stopwatch on a pastel gradient](public/logo.svg)

# Post-Answer Timer

See how long you took to recall a flashcard **after you grade it**. A small badge appears below the practice toolbar. Nothing counts down while you think, and the next card stays in place.

![Illustrated timeline: reveal after 4.2 seconds, spend two more seconds choosing a grade, then see “Last card · 4.2 s” for 3.5 seconds.](public/workflow.svg)

## Try a card

1. Enable the plugin before opening a desktop RemNote practice queue.
2. Think for a few seconds, reveal the answer, then take your time choosing a grade.
3. Choose **Again**, **Hard**, **Good** or **Easy**. The badge shows the time from card load to the first matching reveal, rounded to tenths of a second. Time spent grading or saving the grade doesn't count.

For example, reveal after **4.2 seconds** and grade two seconds later. You’ll see **Last card · 4.2 s**, not 6.2 s. A faster second grade replaces the badge. Skipping the third card produces no new result. Use your usual RemNote controls and shortcuts; the plugin adds no commands or hotkeys.

## Change how long the badge stays

Open **Settings → Plugin Settings → Post-Answer Timer** and edit **Badge duration (seconds)**. Enter `2.75` for a shorter display or `6` to give yourself more time. This changes the next result, not the current badge or your measured recall time.

- Default: **3.5 seconds**. Type `3.5` to reset it.
- Use a decimal point and no units. Values are limited to **0.5–30 seconds**, rounded to the nearest millisecond. For example, `0` uses 0.5 seconds and `45` uses 30.
- Blank or invalid text such as `3s` or `2,5` uses the default. The entered text may stay visible in settings.
- If RemNote cannot read the setting, the timer keeps the last duration it loaded, or 3.5 seconds on first use. Edit the setting again to retry.

## Install locally

Use a desktop RemNote environment that supports local plugins. No marketplace listing is required. If you have a built installation ZIP and an installer that accepts plugin ZIPs, select the installation archive, not the source archive. Otherwise, use the local development route:

1. Get the standalone source and install Node.js 22 or later with npm.
2. In the project root, run:

   ```sh
   npm ci
   npm run dev
   ```

3. In RemNote, open **Settings → Plugins → Build → Develop from localhost**. Enter `http://127.0.0.1:4312/` and choose **Develop**. Review the read permission before enabling the plugin.
4. Leave the server running during practice. If you already have the built ZIP, you can instead serve its extracted root at that address with CORS enabled. `manifest.json` must be at the server root.

## Missing or unexpected results?

- **No badge:** Exit practice and re-enter after enabling the plugin. Use one desktop queue, not mobile or embedded article practice. For local development, check that the server is still running.
- **A card was skipped or repeated:** Missing identifiers, missing reveals, checkpoints and hidden-tab interruptions are deliberately omitted. Undo cannot retract a time you already saw. Revisiting a pending card or repeating it within 15 seconds of completion can suppress the result.
- **Timing differs from a stopwatch:** Timing follows RemNote events, not screen paint. Switching windows without hiding the tab may still count. Recall must finish within ten minutes, and completion must arrive within 15 seconds of reveal. Older completions cannot replace newer ones. A burst beyond 32 tracked IDs pauses measurement for 15 seconds.

## Privacy and removal

The sandbox requests **FocusedSubtree · Read** for queue events, the widget and plugin communication. RemNote manages the display preference. The timer uses temporary card identifiers and timestamps in memory, ignores answer text, and keeps no timing history. It does not query notes, change scheduling, submit grades or send study data to external services.

Exit practice to clear the current result. Disable or remove **Post-Answer Timer** in **Settings → Plugins**. For a localhost installation, open the **Build** tab, then stop the local server after removal. There is no timing log to delete.

## Developer checks

After `npm ci`, run `npm run typecheck`, `npm test`, `npm run validate` and `npm run build`. The build validates the manifest and produces `dist/` and `PluginZip.zip`. The project pins `@remnote/plugin-sdk` 0.0.46.

## License

By coldenate. This project is marked `UNLICENSED`; no open-source license is granted. Third-party components retain their own licenses. See [third-party notices](THIRD_PARTY_NOTICES.txt) and the notices bundled with the installation archive.
