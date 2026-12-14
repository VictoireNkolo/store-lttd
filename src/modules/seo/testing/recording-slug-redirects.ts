import type { PublicLocation, SlugRedirects } from "../ports/slug-redirects";

export class RecordingSlugRedirects implements SlugRedirects {
  readonly calls: { previous: PublicLocation | null; current: PublicLocation }[] = [];

  async slugChanged(previous: PublicLocation | null, current: PublicLocation): Promise<void> {
    this.calls.push({ previous, current });
  }
}
