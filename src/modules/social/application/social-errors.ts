import { DomainError } from "@/shared/kernel/errors";

export class SocialNotFound extends DomainError {
  constructor() {
    super("SOCIAL_NOT_FOUND", "Social item not found.");
  }
}

export class SocialAccountInvalid extends DomainError {
  constructor(readonly field: "name" | "url") {
    super("SOCIAL_ACCOUNT_INVALID", `Invalid social account field: ${field}.`);
  }
}

export class ShareSettingsInvalid extends DomainError {
  constructor(readonly field: "channels" | "template" | "hashtags" | "forbiddenHashtag" | "image" | "gallery") {
    super("SHARE_SETTINGS_INVALID", `Invalid share setting: ${field}.`);
  }
}

export class SocialPostInvalid extends DomainError {
  constructor(readonly field: "title" | "networks" | "link" | "text" | "date" | "image") {
    super("SOCIAL_POST_INVALID", `Invalid publication field: ${field}.`);
  }
}
