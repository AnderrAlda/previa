// A lookup table that reads the catalog when it is indexed, not when the module loads, so it follows the
// language. For the `*_LABEL` tables that screens index by enum value (`KIND_LABEL[venue.kind]`).
export function live<T extends object>(read: () => T): T {
  return new Proxy({} as T, {
    get: (_, key) => Reflect.get(read(), key),
    has: (_, key) => Reflect.has(read(), key),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor: (_, key) => {
      const d = Reflect.getOwnPropertyDescriptor(read(), key);
      return d && { ...d, configurable: true };
    },
  });
}
