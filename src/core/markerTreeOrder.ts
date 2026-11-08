/** Presentation order for marker files and their immediate children. */
export class MarkerTreeOrder {
  private byParent = new Map<string, string[]>();

  constructor(stored?: Readonly<Record<string, readonly string[]>>) {
    if (!stored || typeof stored !== 'object') {
      return;
    }
    for (const [parent, keys] of Object.entries(stored)) {
      if (!Array.isArray(keys)) {
        continue;
      }
      const unique = [...new Set(keys.filter((key) => typeof key === 'string'))];
      if (unique.length > 0) {
        this.byParent.set(parent, unique);
      }
    }
  }

  /** New siblings follow the saved order in their current default order. */
  keys(parent: string, defaults: readonly string[]): string[] {
    const stored = this.byParent.get(parent);
    if (!stored) {
      return [...defaults];
    }
    const remaining = new Set(defaults);
    const ordered = stored.filter((key) => remaining.delete(key));
    return [...ordered, ...remaining];
  }

  /** Moves a sibling before target, or to the end when target is absent. */
  move(
    parent: string,
    defaults: readonly string[],
    source: string,
    target?: string,
  ): boolean {
    if (
      source === target ||
      !defaults.includes(source) ||
      (target !== undefined && !defaults.includes(target))
    ) {
      return false;
    }
    const current = this.keys(parent, defaults);
    const next = current.filter((key) => key !== source);
    next.splice(target === undefined ? next.length : next.indexOf(target), 0, source);
    if (next.every((key, index) => key === current[index])) {
      return false;
    }
    this.byParent.set(parent, next);
    return true;
  }

  /** Groups must contain every live sibling, including currently hidden items. */
  prune(groups: ReadonlyMap<string, readonly string[]>): boolean {
    let changed = false;
    for (const [parent, stored] of this.byParent) {
      const live = new Set(groups.get(parent) ?? []);
      const remaining = stored.filter((key) => live.has(key));
      if (remaining.length === 0) {
        this.byParent.delete(parent);
        changed = true;
      } else if (remaining.length !== stored.length) {
        this.byParent.set(parent, remaining);
        changed = true;
      }
    }
    return changed;
  }

  reset(): void {
    this.byParent.clear();
  }

  snapshot(): Record<string, string[]> {
    return Object.fromEntries(
      [...this.byParent].map(([parent, keys]) => [parent, [...keys]]),
    );
  }
}
