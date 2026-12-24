import { JSONParser } from '@streamparser/json';
import { COUNTER_MODES, normalizeSender } from './count-policy.js';
import { MessageAggregator } from './aggregator.js';

const PART_PATTERN = /^message_(\d+)\.json$/iu;
const MAX_PART_NUMBER = 100_000;
const MAX_BATCH_SIZE = 10_000;

async function textFor(file) {
  if (typeof file?.text === 'string') return file.text;
  if (typeof file?.text === 'function') return file.text();
  throw new TypeError(`Cannot read ${file?.name || 'unnamed export file'}`);
}

function conversationIdentity(parsed) {
  if (typeof parsed.thread_path === 'string' && parsed.thread_path.trim())
    return parsed.thread_path.trim();
  if (typeof parsed.thread_id === 'string' && parsed.thread_id) return 'id:' + parsed.thread_id;
  if (Array.isArray(parsed.thread_path) && parsed.thread_path.length)
    return parsed.thread_path.map(String).join('/');
  return null;
}

function partsReport(files) {
  const parts = files
    .map((file) => ({
      name: String(file?.name || ''),
      match: String(file?.name || '').match(PART_PATTERN),
    }))
    .filter((item) => item.match)
    .map((item) => ({ name: item.name, part: Number(item.match[1]) }))
    .sort((a, b) => a.part - b.part);
  if (parts.some(({ part }) => !Number.isSafeInteger(part) || part < 1 || part > MAX_PART_NUMBER))
    throw new RangeError(`Export part numbers must be between 1 and ${MAX_PART_NUMBER}.`);
  const numbers = new Set(parts.map((p) => p.part));
  if (numbers.size !== parts.length)
    throw Error('Duplicate part number. Select a single conversation folder.');
  const missingParts = [];
  for (let index = 1; index <= (parts.at(-1)?.part || 0); index += 1)
    if (!numbers.has(index)) missingParts.push(index);
  return { parts: parts.map((part) => part.part), missingParts };
}

/**
 * Parses one export file at a time and yields between batches. The caller should run
 * this in a Worker for real File objects, so export bytes never leave the device.
 */
export async function analyzeExportFiles(
  files,
  { selfSenderKey = '', batchSize = 500, onProgress, shouldCancel } = {},
) {
  if (!Array.isArray(files) || !files.length)
    throw new TypeError('Select at least one Messenger JSON export file.');
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE)
    throw new RangeError(`batchSize must be between 1 and ${MAX_BATCH_SIZE}.`);
  const report = partsReport(files);
  const aggregator = new MessageAggregator({ mode: COUNTER_MODES.OFFLINE_EXPORT, selfSenderKey });
  let expectedConversation = null,
    unidentified = false;
  const accept = (message) => {
    if (!message || typeof message !== 'object' || Array.isArray(message))
      throw Error('Invalid message record');
    if (!message.id && !message.message_id && !message.messageId) unidentified = true;
    aggregator.ingest(message);
  };

  let processedFiles = 0;
  for (const file of [...files].sort((a, b) =>
    String(a.name).localeCompare(String(b.name), undefined, { numeric: true }),
  )) {
    if (shouldCancel?.()) throw new Error('Offline analysis cancelled.');
    let parsed;
    try {
      if (typeof file.stream === 'function' && file.size > 1048576) {
        parsed = {};
        const parser = new JSONParser({
          paths: ['$.messages.*', '$.thread_path', '$.thread_id'],
          keepStack: false,
        });
        parser.onValue = ({ key, value, stack, parent }) => {
          if (stack.length === 2) {
            if (!Array.isArray(parent)) throw Error('Expected array');
            parsed.messages = [];
            accept(value);
          } else if (key === 'thread_path' || key === 'thread_id') parsed[key] = value;
        };
        for await (const chunk of file.stream()) {
          if (shouldCancel?.()) throw Error('cancel');
          parser.write(chunk);
          onProgress?.({
            files: files.length,
            processedFiles,
            processedRecords: aggregator.processedRecords,
          });
        }
        if (!parser.isEnded) parser.end();
      } else parsed = JSON.parse(await textFor(file));
    } catch {
      throw new Error(`Invalid JSON export: ${file.name}`);
    }
    if (!Array.isArray(parsed?.messages)) throw new Error(`No messages array in export: ${file.name}`);
    const identity = conversationIdentity(parsed);
    if (files.length > 1 && !identity)
      throw new Error('Cannot verify that all selected export files belong to one conversation.');
    if (identity && expectedConversation && identity !== expectedConversation)
      throw new Error('Selected files belong to different conversations.');
    expectedConversation ||= identity;
    for (let offset = 0; offset < parsed.messages.length; offset += batchSize) {
      if (shouldCancel?.()) throw new Error('Offline analysis cancelled.');
      for (const message of parsed.messages.slice(offset, offset + batchSize)) accept(message);
      onProgress?.({
        files: files.length,
        processedFiles,
        processedRecords: aggregator.processedRecords,
        currentFile: file.name,
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    processedFiles += 1;
  }
  const coverage =
    aggregator.identityLimitReached || aggregator.bucketLimitReached
      ? 'partial-resource-limit'
      : report.missingParts.length
        ? 'partial-export-missing-parts'
        : expectedConversation && !(files.length > 1 && unidentified)
          ? 'complete-selected-export'
          : 'unknown-export-coverage';
  return aggregator.snapshot({
    coverage,
    export: {
      files: processedFiles,
      parts: report.parts,
      missingParts: report.missingParts,
      coverage,
      conversationIdentityVerified: Boolean(expectedConversation),
    },
  });
}

export function senderKeyFromExportParticipant(value) {
  return normalizeSender(value);
}
