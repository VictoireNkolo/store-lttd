import { DomainError } from "@/shared/kernel/errors";

export class PageNotFound extends DomainError {
  constructor() {
    super("PAGE_NOT_FOUND", "Page not found.");
  }
}

export class PageSlugUnavailable extends DomainError {
  constructor(readonly slug: string, readonly reason: "reserved" | "taken" | "invalid") {
    super("PAGE_SLUG_UNAVAILABLE", `The slug "${slug}" cannot be used (${reason}).`);
  }
}

export class PageProtected extends DomainError {
  constructor(readonly action: "delete" | "slug" | "blocks" | "unpublish") {
    super("PAGE_PROTECTED", `A system or module page cannot be changed this way (${action}).`);
  }
}

export class PageTitleRequired extends DomainError {
  constructor() {
    super("PAGE_TITLE_REQUIRED", "A page needs a title.");
  }
}

export class PageVersionNotFound extends DomainError {
  constructor() {
    super("PAGE_VERSION_NOT_FOUND", "Page version not found.");
  }
}

export class ContactSubjectRequired extends DomainError {
  constructor(readonly subjects: string[]) {
    super("CONTACT_SUBJECT_REQUIRED", `The subjects ${subjects.join(", ")} are used by the site buttons.`);
  }
}
