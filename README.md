![FirstChat](assets/banner.svg)

# FirstChat

Find where your conversation began.

[![Version](https://img.shields.io/badge/version-5.0.0--beta.2-126c68)](CHANGELOG.md)
[![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![CI](https://github.com/arafatislam41/FirstChat/actions/workflows/ci.yml/badge.svg?branch=development%2Fv5)](https://github.com/arafatislam41/FirstChat/actions)
[![Downloads](https://img.shields.io/github/downloads/arafatislam41/FirstChat/total)](https://github.com/arafatislam41/FirstChat/releases)
[![Release](https://img.shields.io/github/v/release/arafatislam41/FirstChat?include_prereleases)](https://github.com/arafatislam41/FirstChat/releases)
[![Download ZIP](https://img.shields.io/badge/Download-ZIP-teal)](https://github.com/arafatislam41/FirstChat/releases)
![Manifest V3](https://img.shields.io/badge/Chrome-MV3-16415a)

[বাংলা নির্দেশিকা](README.bn.md) · [Install](README.txt) · [Troubleshooting](SUPPORT.md)

FirstChat opens a dashboard for the selected conversation. No search or scroll starts until you choose a task. Testing includes synthetic conversations and limited live checks on desktop Chrome. Neither a complete count nor the first-ever message is guaranteed.

## Install and update

Use the named beta ZIP when available under Releases. Extract it to a permanent directory. In chrome://extensions enable Developer mode, select Load unpacked and choose the folder containing manifest.json. Developers should build and load dist. Disable older copies. Replace files in the same folder to update, reload the extension and refresh the chat.

## Messenger Tools

Open a full thread in a wide desktop window. Click FirstChat, choose a task and keep the tab visible.

- **Find First Message** defaults to Exhaustive, with 277 normalized terms. Quick selects 12 group representatives. Deep uses the 220-term original dictionary. Custom terms come first. Choose categories, exclude individual words or transfer plain text lists in Settings.
- **Jump to Date** prioritizes the requested day. An exact hit requires visible dated evidence.
- **Message Counter** counts identifiable loaded records or scans from the latest accessible position using overlapping windows. Both are partial. No keyword jumps are used for counting.
- **Conversation Statistics** shows the last count or analyzes local Messenger JSON files. For numbered files choose one conversation only. Enter your export sender name to identify your contribution. Activity buckets use UTC. Export summaries as CSV or JSON, or print the report.
- **Resume Previous Session** rechecks the saved search plan and thread. It restarts the pending term. Full scans and file imports restart from scratch.

An explicit empty state or verified end signal is required before moving to the next keyword. If that evidence is missing, retry, explicitly skip or stop. Skipping yields partial coverage. Even a confirmed visible boundary may omit earlier history. Similar rows, virtual lists, changed labels, encrypted history and missing identifiers limit accuracy. [Counting and recovery details](docs/ARCHITECTURE.md).

## Synthetic browser preview

[Dashboard](assets/light.png) · [Statistics](assets/statistics.png)


![Completed synthetic navigation](assets/completed.png)

[Light](assets/light.png) · [Dark](assets/dark.png) · [Compact](assets/compact.png) · [Settings](assets/settings.png)

## Understanding the result

A stable top with supporting context can indicate the beginning of available history. A possible beginning or stall means evidence was insufficient. Missing synchronization, deleted messages, virtual lists, date ambiguity and interface changes can limit results. The extension cannot recover inaccessible history.

## Permissions and development

activeTab grants temporary access, scripting runs local code and storage holds preferences, optional progress and temporary report data. Search phrases go to Messenger. [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Test scope and roadmap](docs/TESTING.md)

Developed by Md. Arafat Islam. [MIT](LICENSE) © 2026 arafatislam41. Independent of Meta.
