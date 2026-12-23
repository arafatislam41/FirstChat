![FirstChat](assets/banner.svg)

# FirstChat

Find where your conversation began.

[![Version](https://img.shields.io/badge/version-5.0.0--beta.1-126c68)](CHANGELOG.md)
[![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![CI](https://github.com/arafatislam41/FirstChat/actions/workflows/ci.yml/badge.svg?branch=development%2Fv5)](https://github.com/arafatislam41/FirstChat/actions)
[![Release](https://img.shields.io/github/v/release/arafatislam41/FirstChat?include_prereleases)](https://github.com/arafatislam41/FirstChat/releases)
[![Download ZIP](https://img.shields.io/badge/Download-ZIP-teal)](https://github.com/arafatislam41/FirstChat/releases)
![Manifest V3](https://img.shields.io/badge/Chrome-MV3-16415a)

[বাংলা নির্দেশিকা](README.bn.md) · [Install](README.txt) · [Troubleshooting](SUPPORT.md)

FirstChat searches one open Messenger conversation, checks matching dates and tries to scroll toward the earliest history available in this browser. This desktop Chrome beta uses synthetic test pages. Live Facebook and Messenger layouts remain unverified.

## Install and use

Download the named FirstChat beta ZIP under Releases when available. Extract it to a permanent folder on Windows. At `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the folder containing manifest.json. Pin FirstChat and refresh Messenger. Developers should load **dist** after building. The legacy/v4.2 folder contains the historical v4.2 extension for reference.

Open a full conversation in a wide English desktop layout. Click FirstChat once. Keep the tab visible and avoid changing search or scrolling during navigation. Pause and resume as needed. Jump now skips remaining searches after a usable result. Stop or click the icon again to end the run.

- **Smart** starts automatically and can stop when new results no longer improve the date.
- **Quick** uses a small selection of common greetings.
- **Deep** tries the enabled dictionary within safety limits.
- **Target date** uses a requested day as a navigation goal. Exact arrival is not guaranteed.

Open extension options to adjust language, theme, search categories, custom terms or progress retention. To update, replace files in the same folder, reload the extension and refresh the chat. GitHub builds require manual updates.

## Synthetic browser preview

![Completed synthetic navigation](assets/completed.png)

[Light](assets/light.png) · [Dark](assets/dark.png) · [Compact](assets/compact.png) · [Settings](assets/settings.png)

## Understanding the result

A stable top with supporting context can indicate the beginning of available history. A possible beginning or stall means evidence was insufficient. Missing synchronization, deleted messages, virtual lists, date ambiguity and interface changes can limit results. The extension cannot recover inaccessible history.

## Permissions and development

activeTab grants temporary access, scripting runs local code and storage holds preferences and optional progress. Search phrases go to Messenger. [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Test scope and roadmap](docs/TESTING.md)

Developed by Md. Arafat Islam. [MIT](LICENSE) © 2026 arafatislam41. Independent of Meta.
