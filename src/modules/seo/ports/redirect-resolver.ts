// Public port of the seo module for the entry point that answers a request: where does an old address go?
export interface RedirectResolver {
  resolve(path: string): Promise<string | null>;
}
