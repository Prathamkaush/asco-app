// Memory-only resource cache. Authentication and workspace writes never use this cache.
export class ResourceCache {
  private rows = new Map<
    string,
    { data?: unknown; updated: number; pending?: Promise<unknown>; version: number }
  >();
  private epoch = 0;
  constructor(private readonly now: () => number = Date.now) {}
  clear() {
    this.epoch++;
    this.rows.clear();
  }
  invalidate() {
    for (const row of this.rows.values()) {
      row.updated = -Infinity;
      row.version++;
      row.pending = undefined;
    }
  }
  peek<T>(key: string): T | undefined {
    return this.rows.get(key)?.data as T | undefined;
  }
  async read<T>(key: string, load: () => Promise<T>, force = false): Promise<T> {
    let row = this.rows.get(key);
    if (!row) {
      row = { updated: 0, version: 0 };
      this.rows.set(key, row);
    }
    if (row.pending) return row.pending as Promise<T>;
    if (!force && row.data !== undefined && this.now() - row.updated < 30000) return row.data as T;
    const epoch = this.epoch,
      version = row.version,
      target = row;
    const pending = load()
      .then((data) => {
        if (this.epoch !== epoch) throw new Error('Account changed while loading records');
        if (target.version !== version) return this.read(key, load);
        target.data = data;
        target.updated = this.now();
        return data;
      })
      .finally(() => {
        if (target.pending === pending) target.pending = undefined;
      });
    row.pending = pending;
    return pending;
  }
}
export const adminCache = new ResourceCache();
