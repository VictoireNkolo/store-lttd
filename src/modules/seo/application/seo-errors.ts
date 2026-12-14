import { DomainError } from "@/shared/kernel/errors";

export class InvalidRedirectPath extends DomainError {
  constructor(readonly field: "fromPath" | "toPath") {
    super("INVALID_REDIRECT_PATH", `The redirect ${field} is not a valid public path.`);
  }
}

export class RedirectToItself extends DomainError {
  constructor() {
    super("REDIRECT_TO_ITSELF", "A redirect cannot point to its own address.");
  }
}

export class RedirectLoop extends DomainError {
  constructor() {
    super("REDIRECT_LOOP", "This redirect would create a loop with an existing redirect.");
  }
}

export class RedirectAlreadyExists extends DomainError {
  constructor(readonly fromPath: string) {
    super("REDIRECT_ALREADY_EXISTS", `A redirect already starts from "${fromPath}".`);
  }
}

export class RedirectNotFound extends DomainError {
  constructor() {
    super("REDIRECT_NOT_FOUND", "Redirect not found.");
  }
}
