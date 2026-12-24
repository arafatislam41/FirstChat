# Data handling

Clicking FirstChat grants temporary activeTab access. scripting runs local code in the selected conversation. The page and Messenger can observe search terms including custom terms, clicks and scrolling. Avoid sensitive custom queries.

The extension reads visible page text and timestamps in memory. It has no analytics server, cookie access or transcript export. Local extension storage keeps preferences, including custom terms and target date, until reset. Progress can include the best timestamp, query indexes, save time and digests of the route and plan. Digests are pseudonymous and could be guessed. A shared browser profile may expose local data to other users. Use separate profiles.

Retention defaults to seven days. Expired progress is discarded on cleanup, not by a background alarm. Use settings to clear progress, disable retention or reset preferences. Refreshing or restarting requires another toolbar click. Only share sanitized diagnostics.

## Beta 2 counts and exports

Counting is opt-in. The live scanner temporarily compares current and previous windows, including text where stable identifiers are missing. It retains local identity keys and aggregates during analysis. A report handoff uses a random key in chrome.storage.session and removes it when read. Close the dashboard to discard its current aggregate. Clear statistics in the report discards the displayed summary. Settings can clear pending transfers, checkpoints and preferences. Browser restart clears session storage.

A packaged worker parses user-selected JSON locally. The extension does not upload chat files. CSV, JSON and printed summaries can include participant labels and activity dates. Treat them as private. No message body is included by design. Data you save as a report or keyword list remains on disk until you remove it. Search terms entered into Messenger are visible to that service.
