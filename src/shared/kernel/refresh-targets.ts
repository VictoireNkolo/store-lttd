// What a write of a module must refresh once it has changed: the cache tags of the storefront pages that show it
// and the screens that list it. Each module exports one constant, used by its actions and by the trash restoration,
// so that a restored item shows up exactly where a saved one does.
export type RefreshTargets = { readonly tags: readonly string[]; readonly paths: readonly string[] };
