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

// Products of a deleted category go to another category of the same type (BO-05 §2).
export class InvalidReassignment extends DomainError {
  constructor() {
    super("INVALID_REASSIGNMENT", "Products can only be moved to another category of the same type.");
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

// A media can be attached to a product only if it exists, has its alternative text and is a photo (BO-07 §5).
export { MediaNotUsable, type MediaNotUsableReason } from "@/shared/kernel/media-references";

export class TooManyImages extends DomainError {
  constructor(readonly max: number) {
    super("TOO_MANY_IMAGES", `A color accepts at most ${max} images.`);
  }
}

export class ProductNotPublishable extends DomainError {
  constructor(readonly issues: PublicationIssue[]) {
    super("PRODUCT_NOT_PUBLISHABLE", `The product cannot be published: ${issues.map((issue) => issue.code).join(", ")}.`);
  }
}

export type InvalidSuggestionsReason = "self" | "duplicate" | "tooMany" | "unknown" | "unpublished";

// Measurements table of a size chart: every row has a label and one value per column (BO-05 §4).
export class InvalidSizeGuide extends DomainError {
  constructor() {
    super("INVALID_SIZE_GUIDE", "Every row of the size guide needs a label and one value per column.");
  }
}

// Hand-picked suggestions of the product modal (decision of 12 Dec 2026).
export class InvalidSuggestions extends DomainError {
  constructor(readonly reason: InvalidSuggestionsReason) {
    super("INVALID_SUGGESTIONS", `Invalid suggested products: ${reason}.`);
  }
}
