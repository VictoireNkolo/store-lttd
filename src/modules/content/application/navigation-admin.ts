import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { NavigationRepository } from "../ports/navigation-repository";
import { InvalidMenuEntry } from "./content-errors";
import { isSafeLink, type FooterConfigRecord, type MenuEntryInput, type MenuEntryRecord } from "./navigation";
import { OrderedContentAdmin, type ContentActor } from "./ordered-content-admin";

const MODULE_MENUS = "menus";
const MODULE_CREDIT = "credit";
const TARGETS_WITH_VALUE = ["category", "brand", "page", "url"];

export type FooterTextsInput = Pick<FooterConfigRecord, "presentation" | "copyright" | "showAdminAccess" | "showSocialInMobile">;
export type CreditInput = Pick<FooterConfigRecord, "creditText" | "creditUrl" | "creditNewTab">;

// Menus and footer (BO-07 §4). Menu writes need the `menus` right, the credit the `credit` right (checked by the caller).
export class NavigationAdmin {
  private readonly entries: OrderedContentAdmin<MenuEntryRecord, MenuEntryInput>;

  constructor(
    private readonly repository: NavigationRepository,
    private readonly auditLog: AuditLog,
  ) {
    this.entries = new OrderedContentAdmin(repository.entries, auditLog, { module: MODULE_MENUS, entity: "menuEntry" });
  }

  async saveEntry(actor: ContentActor, id: string | null, input: MenuEntryInput): Promise<string> {
    await this.assertValid(id, input);
    return this.entries.save(actor, id, input);
  }

  deleteEntry(actor: ContentActor, id: string): Promise<void> {
    return this.entries.delete(actor, id);
  }

  // Drag and drop: the new order of the entries of one menu level (BO-03.2).
  reorderEntries(actor: ContentActor, orderedIds: readonly string[]): Promise<void> {
    return this.entries.reorder(actor, orderedIds);
  }

  moveEntry(actor: ContentActor, id: string, direction: "up" | "down"): Promise<void> {
    return this.entries.move(actor, id, direction);
  }

  async saveFooterTexts(actor: ContentActor, input: FooterTextsInput): Promise<void> {
    const before = await this.repository.footer();
    await this.repository.saveFooter(input, actor.userId);
    await this.auditLog.record({ userId: actor.userId, action: "footer.updated", module: MODULE_MENUS, entityType: "footer", before: { ...before }, after: { ...input } });
  }

  async saveCredit(actor: ContentActor, input: CreditInput): Promise<void> {
    if (input.creditUrl !== "" && (!isSafeLink(input.creditUrl) || input.creditUrl.startsWith("/"))) throw new InvalidMenuEntry("unsafeLink");
    const before = await this.repository.footer();
    await this.repository.saveFooter(input, actor.userId);
    await this.auditLog.record({ userId: actor.userId, action: "credit.updated", module: MODULE_CREDIT, entityType: "footer", before: { ...before }, after: { ...input } });
  }

  private async assertValid(id: string | null, input: MenuEntryInput): Promise<void> {
    if (TARGETS_WITH_VALUE.includes(input.targetKind) && input.targetValue.trim() === "") throw new InvalidMenuEntry("needsTarget");
    if (input.targetKind === "url" && !isSafeLink(input.targetValue.trim())) throw new InvalidMenuEntry("unsafeLink");
    if (!input.parentId) return;

    const parent = await this.repository.entries.find(input.parentId);
    if (!parent) throw new InvalidMenuEntry("parentNotFound");
    if (parent.parentId !== null || parent.id === id) throw new InvalidMenuEntry("tooDeep");
    if (parent.placement !== input.placement) throw new InvalidMenuEntry("otherPlacement");
  }
}
