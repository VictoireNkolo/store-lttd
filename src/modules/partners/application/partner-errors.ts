import { DomainError } from "@/shared/kernel/errors";

export class PartnerNotFound extends DomainError {
  constructor() {
    super("PARTNER_NOT_FOUND", "Partner not found.");
  }
}

export class PartnerInvalid extends DomainError {
  constructor(readonly field: "name" | "slug" | "description" | "link" | "dates" | "category" | "order") {
    super("PARTNER_INVALID", `Invalid partner field: ${field}.`);
  }
}

export class PartnerSlugTaken extends DomainError {
  constructor(readonly slug: string) {
    super("PARTNER_SLUG_TAKEN", `The slug "${slug}" is already used.`);
  }
}

// `count` includes the partners in the trash: a deleted partner still points at its category until it is purged.
export class PartnerCategoryInUse extends DomainError {
  constructor(
    readonly count: number,
    readonly trashed: number = 0,
  ) {
    super(trashed > 0 ? "PARTNER_CATEGORY_IN_USE_TRASHED" : "PARTNER_CATEGORY_IN_USE", `${count} partner(s) use this category, ${trashed} of them in the trash.`);
  }
}
