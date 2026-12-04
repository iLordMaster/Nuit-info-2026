class VerifiedMap {
  valid = /* @__PURE__ */ new Map();
  version = 0;
  // bumps on every change, for React
  listeners = /* @__PURE__ */ new Set();
  queues = /* @__PURE__ */ new Map();
  map;
  check;
  better;
  constructor(map, check, better) {
    this.map = map;
    this.check = check;
    this.better = better;
    map.observe((event) => event.keysChanged.forEach((key) => this.schedule(key)));
    for (const key of map.keys()) this.schedule(key);
  }
  subscribe = (fn) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  // One review at a time per key, so a slow check never overwrites a newer value.
  schedule(key) {
    const next = (this.queues.get(key) ?? Promise.resolve()).then(() => this.review(key));
    this.queues.set(key, next.catch((error) => console.error("Verification failed:", error)));
  }
  async review(key) {
    const value = this.map.get(key);
    let best = this.valid.get(key);
    if (value !== void 0 && value !== best) {
      let ok = false;
      try {
        ok = await this.check(key, value);
      } catch {
        ok = false;
      }
      if (ok && (best === void 0 || this.better(value, best))) {
        best = value;
        this.valid.set(key, value);
        this.version++;
        this.listeners.forEach((fn) => fn());
      } else if (!ok) {
        console.warn(`Rejected an invalid value for "${key}"`);
      }
    }
    if (best !== void 0 && value !== best && this.map.get(key) === value && JSON.stringify(value) !== JSON.stringify(best)) {
      this.map.set(key, best);
    }
  }
}
export {
  VerifiedMap
};
