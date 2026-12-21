export interface StatusCache<T> {
  get(): T | null;
  set(value: T): T;
  clear(): void;
}
export function createStatusCache<T>(ttlMs: number, clock?: () => number): StatusCache<T>;
