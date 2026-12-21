import { FILE_FORMAT_VERSION, FILE_FORMATS, type FileFormat } from './format';

/**
 * X8: upgrading older file formats. Each step lifts a file from version n to n + 1; a file runs
 * through every step from its own version to the current one. Steps work on plain JSON and never
 * throw on missing parts: a hand-edited file only loses what it never had.
 *
 * Format history:
 * - 1 (stages 0–4)
 * - 2 (stage 5): counters carry `segments` only when they are progress clocks (R8). Version 1
 *   copied the maximum into `segments` for every counter, so the step removes it.
 */
type Json = Record<string, unknown>;
type Step = (file: Json) => Json;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Version 1 → 2 for the block values of one entry. Exported for the browser database upgrade. */
export function blocksV1toV2(blocks: unknown): unknown {
  if (!isObject(blocks)) return blocks;
  const out: Json = {};
  for (const [key, value] of Object.entries(blocks)) {
    if (isObject(value) && value.kind === 'counters' && Array.isArray(value.items)) {
      out[key] = {
        ...value,
        items: value.items.map((item: unknown) => {
          if (!isObject(item)) return item;
          const { segments: _segments, ...rest } = item;
          return rest;
        }),
      };
    } else {
      out[key] = value;
    }
  }
  return out;
}

function entriesV1toV2(entries: unknown): unknown {
  if (!Array.isArray(entries)) return entries;
  return entries.map((entry: unknown) => (isObject(entry) ? { ...entry, blocks: blocksV1toV2(entry.blocks) } : entry));
}

const STEPS: Record<FileFormat, Record<number, Step>> = {
  [FILE_FORMATS.campaign]: {
    1: (file) => ({ ...file, entries: entriesV1toV2(file.entries), libraryEntries: entriesV1toV2(file.libraryEntries) }),
  },
  [FILE_FORMATS.library]: {
    1: (file) => ({ ...file, entries: entriesV1toV2(file.entries) }),
  },
  [FILE_FORMATS.character]: {
    1: (file) =>
      isObject(file.character) ? { ...file, character: { ...file.character, blocks: blocksV1toV2(file.character.blocks) } } : file,
  },
  // The manifest itself did not change; the campaign file inside the package is upgraded on its own.
  [FILE_FORMATS.package]: {
    1: (file) => file,
  },
};

export type UpgradeResult = { ok: true; file: Json; from: number } | { ok: false; version: number };

/**
 * Runs a file of an older version through every step up to FILE_FORMAT_VERSION.
 * A current file comes back unchanged; a version without a path (e.g. 0) is refused.
 */
export function upgradeFile(file: Json, format: FileFormat): UpgradeResult {
  const from = typeof file.formatVersion === 'number' ? file.formatVersion : NaN;
  let current = file;
  for (let version = from; version < FILE_FORMAT_VERSION; version += 1) {
    const step = STEPS[format][version];
    if (!step) return { ok: false, version: from };
    current = { ...step(current), formatVersion: version + 1 };
  }
  return { ok: true, file: current, from };
}
