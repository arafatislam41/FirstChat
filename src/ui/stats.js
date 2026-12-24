const $ = (selector) => document.querySelector(selector);
const n = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const date = (value) => (n(value) > 0 ? new Date(n(value)).toLocaleString() : 'Unavailable');
const numericObject = (value) =>
  Object.fromEntries(
    Object.entries(value && typeof value === 'object' ? value : {}).map(([key, count]) => [
      String(key),
      Math.max(0, n(count)),
    ]),
  );

export function normalizeSnapshot(value) {
  if (!value || typeof value !== 'object') return null;
  return {
    mode: String(value.mode || 'unknown'),
    coverage: String(value.coverage || 'UNKNOWN'),
    totalMessages: Math.max(0, n(value.totalMessages)),
    myMessages: Math.max(0, n(value.myMessages)),
    otherMessages: Math.max(0, n(value.otherMessages)),
    unknownMessages: Math.max(0, n(value.unknownMessages)),
    participants: Array.isArray(value.participants)
      ? value.participants.map((person) => ({
          key: String(person?.key || 'Unknown'),
          count: Math.max(0, n(person?.count)),
          role: String(person?.role || 'unknown'),
        }))
      : [],
    typeCounts: numericObject(value.typeCounts),
    eventCounts: numericObject(value.eventCounts),
    monthlyCounts: numericObject(value.monthlyCounts),
    dailyCounts: numericObject(value.dailyCounts),
    hourlyCounts: numericObject(value.hourlyCounts),
    firstTimestamp: n(value.firstTimestamp) || null,
    lastTimestamp: n(value.lastTimestamp) || null,
    activeDays: Math.max(0, n(value.activeDays)),
    processedRecords: Math.max(0, n(value.processedRecords)),
    duplicates: Math.max(0, n(value.duplicates)),
    identityLimitReached: Boolean(value.identityLimitReached),
  };
}
export function csvEscape(value) {
  const raw = String(value ?? '');
  const text = /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
export function snapshotCsv(snapshot) {
  const rows = [
    ['metric', 'value'],
    ['coverage', snapshot.coverage],
    ['mode', snapshot.mode],
    ['total_messages', snapshot.totalMessages],
    ['my_messages', snapshot.myMessages],
    ['other_messages', snapshot.otherMessages],
    ['unknown_messages', snapshot.unknownMessages],
    ['first_available', date(snapshot.firstTimestamp)],
    ['latest_available', date(snapshot.lastTimestamp)],
    ['active_days', snapshot.activeDays],
    ['processed_records', snapshot.processedRecords],
    ['duplicates_skipped', snapshot.duplicates],
  ];
  for (const person of snapshot.participants) rows.push([`participant:${person.key}`, person.count]);
  for (const [type, count] of Object.entries(snapshot.typeCounts))
    rows.push([`message_type:${type}`, count]);
  return rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
}
const node = (tag, text, className) => {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
};
function metric(parent, label, value) {
  const card = node('div', undefined, 'card');
  card.append(node('div', value, 'metric'), node('div', label, 'label'));
  parent.append(card);
}
function bars(parent, title, values) {
  if (!values.length) return;
  const chart = node('section', undefined, 'chart');
  chart.append(node('h2', title));
  if (values.length > 24) {
    chart.append(node('small', 'Most recent 24 active intervals, UTC'));
    values = values.slice(-24);
  }
  const maximum = Math.max(1, ...values.map(([, value]) => value));
  for (const [key, value] of values) {
    const row = node('div', undefined, 'bar-row');
    const bar = node('div', undefined, 'bar');
    bar.style.width = `${Math.max(0, Math.round((value / maximum) * 100))}%`;
    row.append(node('span', key, 'label'), bar, node('span', String(value), 'label'));
    chart.append(row);
  }
  parent.append(chart);
}
function donut(parent, snapshot) {
  const values = snapshot.participants.map((p, i) => [
    p.key,
    p.count,
    'hsl(' + ((165 + i * 67) % 360) + ' 58% 43%)',
  ]);
  const rest = snapshot.totalMessages - values.reduce((t, p) => t + p[1], 0);
  if (rest > 0) values.push(['Unknown', rest, '#8b5ab5']);
  if (!values.length) return;
  const total = values.reduce((sum, [, count]) => sum + count, 0);
  let offset = 0;
  const slices = values.map(([, count, color]) => {
    const next = offset + (count / total) * 100;
    const slice = `${color} ${offset}% ${next}%`;
    offset = next;
    return slice;
  });
  const chart = node('section', undefined, 'chart');
  chart.append(node('h2', 'Participant contribution'));
  const circle = node('div', undefined, 'donut');
  circle.style.background = `conic-gradient(${slices.join(',')})`;
  chart.append(circle);
  const legend = node('div', undefined, 'legend');
  for (const [label, count] of values)
    legend.append(node('span', `${label}: ${count} (${Math.round((count / total) * 100)}%)`, 'label'));
  chart.append(legend);
  parent.append(chart);
}
function render(snapshot) {
  const content = $('#content');
  content.replaceChildren();
  const coverage = $('#coverage');
  if (!snapshot) {
    coverage.hidden = true;
    content.append(
      node(
        'div',
        'No local conversation aggregate is available yet. Run a count or import one conversation export. Files stay on this device.',
        'empty',
      ),
    );
    return;
  }
  coverage.hidden = false;
  coverage.textContent = `Coverage: ${snapshot.coverage}. ${snapshot.mode === 'offline-export' ? 'Selected files are analysed locally; no message text is exported.' : 'Statistics only include the data this run could verify.'}`;
  const grid = node('section', undefined, 'grid');
  [
    ['Total messages', snapshot.totalMessages],
    ['You', snapshot.myMessages],
    ['Other participants', snapshot.otherMessages],
    ['Unknown sender', snapshot.unknownMessages],
    ['First available', date(snapshot.firstTimestamp)],
    ['Latest available', date(snapshot.lastTimestamp)],
    ['Active days', snapshot.activeDays || 'Unavailable'],
    ['Processed records', snapshot.processedRecords],
  ].forEach(([label, value]) => metric(grid, label, String(value)));
  const peak = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (snapshot.activeDays) {
    metric(
      grid,
      'Average per active day',
      (Object.values(snapshot.dailyCounts).reduce((a, b) => a + b, 0) / snapshot.activeDays).toFixed(1),
    );
    for (const [k, o] of [
      ['day', snapshot.dailyCounts],
      ['month', snapshot.monthlyCounts],
      ['hour', snapshot.hourlyCounts],
    ])
      if (peak(o)) metric(grid, 'Most active ' + k + ' (UTC)', peak(o));
  }
  if (snapshot.firstTimestamp && snapshot.lastTimestamp)
    metric(
      grid,
      'Observed span (days)',
      ((snapshot.lastTimestamp - snapshot.firstTimestamp) / 86400000).toFixed(1),
    );
  content.append(grid);
  const people = node('section', undefined, 'chart');
  people.append(node('h2', 'Participants'));
  for (const p of snapshot.participants)
    people.append(
      node(
        'p',
        p.key +
          ' · ' +
          p.count +
          ' (' +
          ((100 * p.count) / Math.max(1, snapshot.totalMessages)).toFixed(1) +
          '%)',
      ),
    );
  if (snapshot.participants.length) content.append(people);
  const charts = node('section', undefined, 'charts');
  donut(charts, snapshot);
  bars(
    charts,
    'Monthly activity',
    Object.entries(snapshot.monthlyCounts).sort(([a], [b]) => a.localeCompare(b)),
  );
  bars(
    charts,
    'Daily activity',
    Object.entries(snapshot.dailyCounts).sort(([a], [b]) => a.localeCompare(b)),
  );
  bars(
    charts,
    'Hourly distribution',
    Object.entries(snapshot.hourlyCounts).sort(([a], [b]) => n(a) - n(b)),
  );
  bars(charts, 'Calls and events', Object.entries(snapshot.eventCounts));
  bars(
    charts,
    'Message types',
    Object.entries(snapshot.typeCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]),
  );
  content.append(charts);
}
function download(name, type, value) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([value], { type }));
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}
async function getSnapshot() {
  try {
    const result = await chrome.runtime.sendMessage({ type: 'firstchat:get-stats' });
    return normalizeSnapshot(result?.snapshot ?? result);
  } catch {
    return null;
  }
}
function startOffline(files, setSnapshot) {
  files = files.filter((f) =>
    f.webkitRelativePath ? /^message_\d+\.json$/i.test(f.name) : /\.json$/i.test(f.name),
  );
  if (!files.length) {
    $('#status').textContent = 'Select conversation JSON files.';
    return;
  }
  setSnapshot(null);
  globalThis.firstChatOfflineWorker?.postMessage({ type: 'cancel' });
  globalThis.firstChatOfflineWorker?.terminate();
  const runId = crypto.randomUUID?.() || String(Date.now());
  let worker;
  try {
    worker = new Worker(chrome.runtime.getURL('analytics-worker.js'));
  } catch {
    $('#status').textContent = 'Offline analyser is unavailable in this build.';
    return;
  }
  globalThis.firstChatOfflineWorker = worker;
  $('#status').textContent = `Analysing ${files.length} local file(s)…`;
  worker.onerror = () => {
    $('#status').textContent = 'Analysis stopped. Check file format and size.';
    worker.terminate();
  };
  worker.onmessage = (event) => {
    const message = event.data || {};
    if (message.runId !== runId) return;
    if (message.type === 'progress')
      $('#status').textContent =
        `Analysing local files: ${message.progress?.processedFiles || 0}/${files.length}`;
    if (message.type === 'complete') {
      setSnapshot(normalizeSnapshot(message.result));
      $('#status').textContent = 'Offline analysis complete. Files stayed on this device.';
      worker.terminate();
    }
    if (message.type === 'error') {
      $('#status').textContent =
        `Offline analysis could not finish: ${message.error || 'unknown error'}`;
      worker.terminate();
    }
  };
  worker.postMessage({
    type: 'analyze',
    runId,
    files,
    options: { selfSenderKey: String($('#self-sender-key').value || '').trim() },
  });
}
async function main() {
  let snapshot = await getSnapshot();
  const setSnapshot = (value) => {
    snapshot = value;
    render(snapshot);
  };
  setSnapshot(snapshot);
  $('#status').textContent = snapshot ? 'Local aggregate loaded.' : 'No local aggregate yet.';
  $('#clear').onclick = async () => {
    globalThis.firstChatOfflineWorker?.terminate();
    for (const id of ['#offline-files', '#offline-folder', '#self-sender-key']) $(id).value = '';
    await chrome.runtime.sendMessage({ type: 'firstchat:clear-stats' }).catch(() => undefined);
    setSnapshot(null);
    $('#status').textContent = 'Local statistics cleared.';
  };
  $('#export-json').onclick = () => {
    if (snapshot)
      download('FirstChat-statistics.json', 'application/json', JSON.stringify(snapshot, null, 2));
  };
  $('#export-csv').onclick = () => {
    if (snapshot) download('FirstChat-statistics.csv', 'text/csv;charset=utf-8', snapshotCsv(snapshot));
  };
  $('#print').onclick = () => window.print();
  for (const id of ['#offline-files', '#offline-folder'])
    $(id).onchange = (event) => startOffline([...(event.target.files || [])], setSnapshot);
}
if (typeof document !== 'undefined') main();
