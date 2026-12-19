import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- Node module, only in tests
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom's Blob does not survive fake-indexeddb's structured clone; Node's does,
// like a real browser's Blob in IndexedDB.
globalThis.Blob = NodeBlob as unknown as typeof Blob;
globalThis.File = NodeFile as unknown as typeof File;

afterEach(() => cleanup());

// jsdom has <dialog> but no modal behaviour; enough for tests: open/close and the close event.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
