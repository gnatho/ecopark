# 书院英语 · Academy English

[Open the practice site](https://gnatho.github.io/ecopark/)

Chinese-first listening practice with prerecorded American English. Tap a line to hear it. The repeat button loops one line. 整篇播放 plays a full speech and 跟读留白 adds time to repeat each sentence. Change the default 0.8× speed in the header.

The website runs entirely from the docs directory. Open its index.html directly or serve that directory through GitHub Pages. Audio, illustrations and the interface are local. Only the current browser stores progress, including playback speed, listened lines, learned items and test results. Clearing site data removes it. An offline copy downloaded at a different path may have separate progress.

## Adding a week

1. Add a UTF-8 text file under lessons. Use a stable, short filename like 11-heritage.txt. The numeric prefix controls sort order within the numbered lessons. The first field of the header controls the visible class number. Leave existing filenames unchanged.
2. Copy the format of an earlier lesson. Write one playable line per row. Use a section heading beginning with #. The first two fields are English and Chinese. Optional third and fourth fields hold a short language note and speaker. Use one English alternative per row. Omit assignments and planning notes.
3. Put a supplied speech in speeches with one section and one row per sentence. Link it by adding its filename without .txt as the fourth header field of a lesson. No speech is required for a lesson. An optional fifth field holds the class date in YYYY-MM-DD format. On that local date, 今日课程 links directly to the lesson from the home page. Leave the fourth field empty for a dated lesson without a speech.
4. Regenerate the course and any missing MP3s with the command below. Review the wording, proper names and numbers before publishing. Recordings are keyed by English text. Identical lines reuse one file and one learned status. A translation correction leaves that status intact.
5. For each new review item, set an illustration in docs/art.js using its exact English wording. Each 4 × 4 sheet in images/cards-N.webp covers 16 IDs in reading order, starting at 16 × N. A new line without a match displays a book until it has artwork. Dialogue turns are for listening only.
6. Run the checks, review the changes, then commit the source texts, new recordings, updated content.js and any art changes. GitHub Pages publishes main at /docs. Keep personal teaching notes and unedited handouts outside this public repository.

### Sample text format

    第 7 课|问路、指路与出行导航|Asking for & giving directions||2026-12-31

    #常用表达|Useful expressions
    Take the second right.|在第二个路口向右转。

    #对话|Dialogue
    Is it across from the main hall?|是在主厅对面吗？||外宾
    Yes, it is right next to the tea room, across from the main hall. You can't miss it!|是的，就在茶室旁边，主厅对面。您一定能看到的！||您

### Recording and checks

Use Python 3.12 and install tools/requirements.txt to create new audio. Keep Kokoro v1.0 model.onnx and voices.bin together in a separate local directory. The build uses the af_heart voice. The website does not run a voice model.

    python tools/build.py --model-dir /path/to/voice-files
    python tools/build.py --check

Use the --redo option with an exact English line to replace one take. The check command only needs Python. It verifies that the index is current, speech links resolve and all recordings are present.

For the optional browser test, install playwright-core and use Chrome or set CHROMIUM to a Chromium executable. The test opens a fresh browser profile and exercises playback, quiz scoring, flashcards, local storage and screen sizes.

    npm install --no-save playwright-core
    node tools/smoke.cjs

### Practice rules

Review rounds contain up to five items. 已掌握 removes an item from regular review wherever it appears. 重新复习 puts it back. Tests draw ten distinct prompts from the selected scope. Learned items are excluded by default. Dialogue and long speech excerpts stay out of the test pool.
