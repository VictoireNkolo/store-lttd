import { DomainError } from "@/shared/kernel/errors";

export class ContentItemNotFound extends DomainError {
  constructor(entity: string) {
    super("NOT_FOUND", `${entity} not found.`);
  }
}

// A new order that does not name every item of its list once: the list changed meanwhile, or the request was forged.
export class ItemOrderStale extends DomainError {
  constructor() {
    super("ITEM_ORDER_STALE", "The list changed: reload it before reordering.");
  }
}

export class InvalidMenuEntry extends DomainError {
  constructor(readonly reason: "needsTarget" | "unsafeLink" | "parentNotFound" | "tooDeep" | "otherPlacement") {
    super("INVALID_MENU_ENTRY", `Invalid menu entry: ${reason}.`);
  }
}

export class InvalidPopularSearch extends DomainError {
  constructor(readonly reason: "empty" | "tooLong" | "duplicate" | "limitReached") {
    super("INVALID_POPULAR_SEARCH", `Invalid popular search: ${reason}.`);
  }
}

export class InvalidHomeContent extends DomainError {
  constructor(readonly reason: "needsImage" | "unsafeLink" | "invalidPeriod" | "notEnoughItems") {
    super("INVALID_HOME_CONTENT", `Invalid home content: ${reason}.`);
  }
}
