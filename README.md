# FirstChat

A Chrome extension that helps you reach the earliest available messages in a long Messenger conversation. Click once in an open chat to start. A Bengali progress panel shows the search count, the earliest date found and the scroll progress.

**Version 4.1.0** · Manifest V3 · Desktop Chrome · English Messenger interface · [বাংলা নির্দেশিকা](README.txt)

## Install

1. Download the repository using **Code → Download ZIP** and extract it to a permanent folder.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin FirstChat to the toolbar. Reload any Messenger tabs that were open during installation.

To update, replace the files in the same folder, click **Reload** on the extension card and refresh Messenger. Keep only one copy enabled.

## Use

Open a full conversation at [Facebook Messages](https://www.facebook.com/messages/) in a wide window. Set the Messenger interface to English. Click the FirstChat toolbar icon once and keep the tab in front. Avoid changing the search or scrolling while it runs.

- **Pause / Resume** controls the current run.
- **Stop** or another toolbar click closes the panel.
- Switching conversations or reloading the page ends the run.

## How it works

FirstChat searches for 12 Bengali and English greetings in the current conversation. For each phrase, it waits for more results, opens the last available match and reads the date displayed in the conversation. This helps distinguish results that Messenger labels only as “1y”.

It revisits the earliest dated location it found, then scrolls upward. Version 4.1 looks for a stable profile image, encryption notice and dated message near the top. If older messages stop loading without these signs, the panel reports that it could not confirm the start.

## Limits and troubleshooting

- Messenger controls, result order and available history vary. A nearby timestamp may be used when an exact match is unavailable. A date shown here describes what this browser can display.
- If no greeting yields a usable date, FirstChat stops. The search phrases are defined in `first.js`.
- If search cannot open, use the full desktop conversation and check that **Conversation information → Search** is available. The panel is in Bengali even when Messenger is in English.
- No recovery of deleted or unsynced messages. If you expect earlier history, check another device where the conversation is already available.
- The v4.0 search and navigation flow was tested in a live conversation. The v4.1 start indicator has been tested with simulated page elements.

## Privacy and permissions

FirstChat uses `activeTab` and `scripting` to run in the selected tab after a toolbar click. It reads visible chat text, search results and timestamps locally. Search phrases go into Messenger’s own search box. The extension does not save transcripts, send messages, collect analytics or contact a separate server.

When reporting a bug, include the browser version, Messenger interface language and the step that failed. Remove names, message text and conversation links from any screenshot.

FirstChat is an independent project and is not affiliated with Meta.
