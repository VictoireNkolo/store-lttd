import { DomainError } from "@/shared/kernel/errors";

export class PartnerNotFound extends DomainError {
  constructor() {
    super("PARTNER_NOT_FOUND", "Partner not found.");
  }
}

export class PartnerInvalid extends DomainError {
  constructor(readonly field: "name" | "slug" | "description" | "link" | "dates" | "category") {
    super("PARTNER_INVALID", `Invalid partner field: ${field}.`);
  }
}

export class PartnerSlugTaken extends DomainError {
  constructor(readonly slug: string) {
    super("PARTNER_SLUG_TAKEN", `The slug "${slug}" is already used.`);
  }
}

export class PartnerCategoryInUse extends DomainError {
  constructor(readonly count: number) {
    super("PARTNER_CATEGORY_IN_USE", `${count} partner(s) use this category.`);
  }
}
