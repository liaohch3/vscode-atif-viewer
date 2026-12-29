import type { WebviewToExtensionMessage } from '../../src/types/messages';

interface VsCodeApi {
  postMessage(message: WebviewToExtensionMessage): void;
  getState<T>(): T | undefined;
  setState<T>(state: T): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

let cachedApi: VsCodeApi | null | undefined;

function getApi(): VsCodeApi | null {
  if (cachedApi !== undefined) {
    return cachedApi;
  }
  if (typeof acquireVsCodeApi === 'function') {
    cachedApi = acquireVsCodeApi();
  } else {
    cachedApi = null;
  }
  return cachedApi;
}

export function isVsCodeWebview(): boolean {
  return getApi() !== null;
}

export function postToExtension(message: WebviewToExtensionMessage): void {
  const api = getApi();
  if (api) {
    api.postMessage(message);
  }
}
