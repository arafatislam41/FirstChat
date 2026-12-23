<div align="center">

# FirstChat

**Find the beginning of a long Messenger conversation.**

[![MIT License](https://img.shields.io/badge/License-MIT-147D71?style=flat-square)](LICENSE)
[![Version 4.1.0](https://img.shields.io/badge/Version-v4.1.0-315B9A?style=flat-square)](https://github.com/arafatislam41/FirstChat/releases/tag/v4.1.0)
[![Download ZIP](https://img.shields.io/badge/Download-ZIP-17683C?style=flat-square&logo=github&logoColor=white)](https://github.com/arafatislam41/FirstChat/archive/refs/tags/v4.1.0.zip)

Desktop Chrome · Manifest V3 · [বাংলা নির্দেশিকা](README.txt)

</div>

FirstChat searches the open chat for familiar greetings, compares the dates of matching messages, then scrolls up from the earliest dated result it can verify. One click starts the search. You don’t need to remember your first message.

## FirstChat in action

<img align="right" src="./firstchat-panel.svg" alt="FirstChat 4.1 Bengali panel showing 12 completed searches, 10 dates found and 15 scroll steps. Timestamps are hidden." width="365">

**1. Search the conversation**  
FirstChat tries 12 greetings in Bengali and English, including “আসসালামু আলাইকুম” and “Good Night”.

**2. Compare dates**  
Several matches can share the same “1y” label. FirstChat opens the last available result for each greeting and reads the date in the chat.

**3. Scroll to the start**  
It returns to the earliest dated match and scrolls up. The panel shows search progress, the best match and the scroll count.

<br clear="right">

*FirstChat 4.1 in a live conversation. Private timestamps have been removed.*

## Install in Chrome

1. [Download FirstChat v4.1.0](https://github.com/arafatislam41/FirstChat/archive/refs/tags/v4.1.0.zip) and extract the ZIP to a folder you’ll keep.
2. Open `chrome://extensions/` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.
4. Pin **FirstChat** to the toolbar and refresh any open Messenger tabs.

**To update**, replace the files in the same folder, click **Reload** on the extension card and refresh Messenger.

## Start a search

Open a full conversation in [Facebook Messages](https://www.facebook.com/messages/) and click the **FirstChat** toolbar icon. Use the English Messenger interface in a wide desktop window. The progress panel is in Bengali.

Keep the tab in front and let FirstChat control search and scrolling. **Pause** and **Resume** let you interrupt a run. Click **Stop** or the toolbar icon again to close the panel. Switching conversations or refreshing the tab ends the run.

## Understanding the result

| What you see | What it means |
| --- | --- |
| Start of visible history | FirstChat found a stable profile image, encryption notice and dated message near the top. Earlier history may exist on another device. |
| No dated match | None of the greetings produced a usable date. You can change the phrases in [first.js](first.js) and reload the extension. |
| Loading stopped | Older messages stopped appearing before FirstChat could verify the start. Check your connection and try again. |
| Search unavailable | Open the full desktop chat and check that **Conversation information → Search** is available in English. |

Messenger can limit search results or show only part of a conversation. FirstChat may use a nearby timestamp when an exact match is unavailable. It cannot recover deleted messages or restore unsynced history.

## Privacy and permissions

FirstChat uses [two Chrome permissions](manifest.json). `activeTab` grants temporary access to the tab you select. `scripting` runs the search and scroll controls there.

Message text and timestamps are processed in the tab. Search terms go into Messenger’s own search box. FirstChat does not save transcripts, send messages, collect analytics or contact a separate server.

[Report an issue](https://github.com/arafatislam41/FirstChat/issues) with your Chrome version, Messenger language and the step that failed. Remove names, conversation links and message text from screenshots.

## License

[MIT License](LICENSE) · Copyright © 2026 arafatislam41

FirstChat is an independent project and is not affiliated with Meta.
