import { DomainError } from "@/shared/kernel/errors";
import type { PublicationIssue } from "./publication-check";

export class CatalogItemNotFound extends DomainError {
  constructor(readonly entity: string) {
    super("NOT_FOUND", `${entity} not found.`);
  }
}

export class SlugAlreadyTaken extends DomainError {
  constructor(readonly slug: string) {
    super("SLUG_ALREADY_TAKEN", `The slug "${slug}" is already used.`);
  }
}

export class ReferenceAlreadyTaken extends DomainError {
  constructor(readonly value: string) {
    super("REFERENCE_ALREADY_TAKEN", `The reference "${value}" is already used.`);
  }
}

export type InUseReason =
  | "typeHasCategories"
  | "categoryHasProducts"
  | "categoryHasChildren"
  | "brandHasSeries"
  | "brandHasProducts"
  | "brandIsPrimary"
  | "seriesHasProducts"
  | "colorIsUsed"
  | "sizeChartIsUsed";

// Deletion blocked by a dependency (BO-05.7): the reason is shown to the user.
export class DeletionBlocked extends DomainError {
  constructor(
    readonly reason: InUseReason,
    readonly count: number,
  ) {
    super("DELETION_BLOCKED", `Deletion blocked: ${reason} (${count}).`);
  }
}

export type InvalidParentReason = "self" | "otherType" | "tooDeep";

export class InvalidCategoryParent extends DomainError {
  constructor(readonly reason: InvalidParentReason) {
    super("INVALID_CATEGORY_PARENT", `Invalid parent category: ${reason}.`);
  }
}

export class InvalidCategoryAssignment extends DomainError {
  constructor(readonly typeName: string) {
    super("INVALID_CATEGORY_ASSIGNMENT", `Only one category of type "${typeName}" is allowed.`);
  }
}

export class SeriesOfAnotherBrand extends DomainError {
  constructor() {
    super("SERIES_OF_ANOTHER_BRAND", "The series must belong to the product's brand.");
  }
}

export class ProductNotPublishable extends DomainError {
  constructor(readonly issues: PublicationIssue[]) {
    super("PRODUCT_NOT_PUBLISHABLE", `The product cannot be published: ${issues.map((issue) => issue.code).join(", ")}.`);
  }
}
