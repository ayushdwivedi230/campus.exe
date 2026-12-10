const volatile = new Map<string, unknown>();
export function read<T>(key: string, fallback: T): T {
  if (volatile.has(key)) return volatile.get(key) as T;
  try {
    return JSON.parse(localStorage.getItem("campus." + key) || "null") ?? fallback;
  } catch { return fallback; }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem("campus." + key, JSON.stringify(value));
    volatile.delete(key);
  } catch {
    volatile.set(key, value);
  }
}
export function sessionValue(key: string) {
  try { return sessionStorage.getItem("campus." + key); }
  catch { return null; }
}
export function markBooted() {
  try { sessionStorage.setItem("campus.booted", "1"); }
  catch { /* A storage-restricted embed can still play. */ }
}
