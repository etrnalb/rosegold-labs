/**
 * A value saved in the visitor's browser (localStorage) and shared by every component and open tab.
 * Use it with React's useSyncExternalStore.
 *
 * - Every change starts from what is saved right now, so two tabs can't overwrite each other.
 * - `parse` turns whatever was saved into a usable value, so old or damaged data can't break the site.
 * - If the browser blocks storage, the value lives in memory until the page is closed.
 */
export function browserStore<T>(key: string, empty: T, parse: (saved: unknown) => T) {
  let text: string | null = null; // the saved text `value` was read from
  let value = empty;
  let memoryOnly = false;
  const listeners = new Set<() => void>();

  function savedText() {
    if (memoryOnly) return text;
    try {
      return localStorage.getItem(key);
    } catch {
      memoryOnly = true;
      return text;
    }
  }

  function get(): T {
    const saved = savedText();
    if (saved !== text) {
      text = saved;
      try {
        value = saved === null ? empty : parse(JSON.parse(saved));
      } catch {
        value = empty;
      }
    }
    return value;
  }

  function set(change: (current: T) => T) {
    value = change(get());
    text = JSON.stringify(value);
    if (!memoryOnly) {
      try {
        localStorage.setItem(key, text);
      } catch {
        memoryOnly = true; // blocked or full
      }
    }
    for (const listener of listeners) listener();
  }

  function subscribe(listener: () => void) {
    // Fires when another tab changes the value.
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { get, set, subscribe, getServer: () => empty };
}
