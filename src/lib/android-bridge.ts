"use client";

import { useSyncExternalStore } from "react";

type Bridge = {
  postMessage: (message: string) => void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
};

declare global {
  interface Window {
    JournalAndroid?: Bridge;
  }
}

const subscribe = () => () => {};

export function useAndroidApp() {
  return useSyncExternalStore(subscribe, () => !!window.JournalAndroid, () => false);
}

export function sendAndroid(message: { type: "schedules"; times: string[]; entries: string[] }
  | { type: "loginLink" | "status" | "enable" | "disable" | "settings" }) {
  window.JournalAndroid?.postMessage(JSON.stringify(message));
}
