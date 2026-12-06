import { useSyncExternalStore } from "react";

const KEY = "snow";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSnowEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

export function useSnowEnabled(): boolean {
  return useSyncExternalStore(subscribe, read, () => true);
}
