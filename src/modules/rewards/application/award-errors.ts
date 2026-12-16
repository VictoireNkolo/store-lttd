import { DomainError } from "@/shared/kernel/errors";
import type { RequiredField } from "./award";

export class AwardNotFound extends DomainError {
  constructor() {
    super("AWARD_NOT_FOUND", "Award not found.");
  }
}

// The form refuses to save while a mandatory field is missing (BO-06.7).
export class AwardIncomplete extends DomainError {
  constructor(readonly missing: RequiredField[]) {
    super("AWARD_INCOMPLETE", `Missing mandatory fields: ${missing.join(", ")}.`);
  }
}

export class AwardInvalid extends DomainError {
  constructor(readonly field: "slug" | "year" | "month" | "link" | "category" | "products" | "order") {
    super("AWARD_INVALID", `Invalid award field: ${field}.`);
  }
}

export class AwardSlugTaken extends DomainError {
  constructor(readonly slug: string) {
    super("AWARD_SLUG_TAKEN", `The slug "${slug}" is already used.`);
  }
}

// `count` includes the awards in the trash: a deleted award still points at its category until it is purged.
export class AwardCategoryInUse extends DomainError {
  constructor(
    readonly count: number,
    readonly trashed: number = 0,
  ) {
    super(trashed > 0 ? "AWARD_CATEGORY_IN_USE_TRASHED" : "AWARD_CATEGORY_IN_USE", `${count} award(s) use this category, ${trashed} of them in the trash.`);
  }
}

export class AwardCategoryInvalid extends DomainError {
  constructor() {
    super("AWARD_CATEGORY_INVALID", "A category needs a name.");
  }
}
