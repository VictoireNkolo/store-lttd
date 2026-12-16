import { DomainError } from "@/shared/kernel/errors";

export class AmbassadorNotFound extends DomainError {
  constructor() {
    super("AMBASSADOR_NOT_FOUND", "Ambassador not found.");
  }
}

// Publication refused without the image-rights agreement (docs/commun/02, commun/07).
export class MissingConsent extends DomainError {
  constructor(readonly missing: ("date" | "document")[]) {
    super("MISSING_CONSENT", `An ambassador cannot be published without the consent ${missing.join(" and ")}.`);
  }
}

export class AmbassadorInvalid extends DomainError {
  constructor(readonly field: "name" | "slug" | "portrait" | "bio" | "links" | "dates" | "products" | "videos" | "order") {
    super("AMBASSADOR_INVALID", `Invalid ambassador field: ${field}.`);
  }
}

export class AmbassadorSlugTaken extends DomainError {
  constructor(readonly slug: string) {
    super("AMBASSADOR_SLUG_TAKEN", `The slug "${slug}" is already used.`);
  }
}
