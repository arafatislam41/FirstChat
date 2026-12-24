# Runtime

The service worker checks the tab URL before using activeTab and scripting. The injected bundle owns one controller in the isolated world. It binds the current route, settings and a closed Shadow DOM panel to a runner. The runner coordinates cancellation, a search plan, evidence comparisons, jump verification and scroll samples. The adapter owns page selectors. Treat all page text as untrusted.

Settings live in chrome.storage.local. A digest of the origin and route scopes a checkpoint. A separate plan digest invalidates saved indexes after keyword changes. Schema mismatches are discarded. No service worker must stay awake for the tab to run.

package.json supplies the display version. The manifest template uses the numeric core plus version_name for prereleases. esbuild bundles the worker, dashboard, statistics and options entry points without dynamic code loading. The package script reads an explicit file list and compares the extracted archive byte for byte.

## Counting policy

Each identifiable message record contributes at most one primary type, including multiple attachments. Calls, reactions, system events, placeholders and separators are excluded from the message total. Attached reactions add no messages. A sender who cannot be classified as self or other stays unknown. The total is the sum of those three buckets. Per-name counts can merge namesakes. Activity charts use dated messages in UTC. Missing evidence can leave classifications incomplete.

The live reader inspects the mounted transcript only. Full scan settles at the accessible bottom then moves up by overlapping windows. Stable identifiers are preferred. Otherwise prefix/suffix alignment conservatively estimates overlap without collapsing repeats within a batch. A missing connection between windows ends the scan as partial. Counts do not establish coverage of inaccessible history.

The local worker processes one file at a time. Above 1 MiB it streams the messages array through @streamparser/json. Supported fields include sender_name, senderName, timestamp_ms and timestamp. Multi-file input requires matching thread_path or thread_id. Explicit message IDs enable cross-file deduplication. Without IDs, identical messages survive and overlapping exports can overcount. Complete selected export describes the input only. Encrypted archives must already have been exported in a supported readable JSON structure.

## Search

The route and search plan scope schema 2 progress. Completed and explicitly skipped terms have separate counters. A stalled term needs a user decision. The adapter scans scrollable lists or indexed previous-result controls. Temporary stability is insufficient. A bounded lack of progress yields a stall. Resume starts the pending term again and revalidates the selected timestamp. Full scans do not persist private identity sets.
