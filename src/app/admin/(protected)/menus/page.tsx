import type { Metadata } from "next";
import { contentAdmin } from "@/composition-root";
import { deleteMenuEntryAction, reorderMenuEntriesAction, saveCreditAction, saveFooterAction, saveMenuEntryAction } from "@/modules/content/adapters/in/next/navigation-actions";
import { addPopularSearchAction, movePopularSearchAction, removePopularSearchAction, renamePopularSearchAction } from "@/modules/content/adapters/in/next/popular-search-actions";
import { POPULAR_SEARCH_MAX, POPULAR_SEARCH_MAX_LENGTH } from "@/modules/content/application/popular-searches";
import { MoveButtons } from "@/modules/content/adapters/ui/admin/move-buttons";
import { MENU_PLACEMENTS, MENU_TARGET_KINDS, MENU_VISIBILITIES, type MenuEntryRecord } from "@/modules/content/application/navigation";
import { isSuperAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { AdminTabs, ItemPanel } from "@/shared/ui/admin-tabs";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { SortableList } from "@/shared/ui/sortable-list";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().adminMenus.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const text = () => getMessages().adminMenus;

function EntryFields({ entry, roots }: { entry?: MenuEntryRecord; roots: MenuEntryRecord[] }) {
  const t = text();
  return (
    <>
      <TextField label={t.fields.label} name="label" defaultValue={entry?.label} required />
      <SelectField label={t.fields.placement} name="placement" defaultValue={entry?.placement ?? "main"} options={MENU_PLACEMENTS.map((value) => ({ value, label: t.placements[value] }))} />
      <SelectField label={t.fields.kind} name="targetKind" defaultValue={entry?.targetKind ?? "store"} options={MENU_TARGET_KINDS.map((value) => ({ value, label: t.kinds[value] }))} />
      <TextField label={t.fields.value} name="targetValue" defaultValue={entry?.targetValue ?? ""} hint={t.fields.valueHint} />
      <SelectField label={t.fields.visibility} name="visibility" defaultValue={entry?.visibility ?? "always"} options={MENU_VISIBILITIES.map((value) => ({ value, label: t.visibilities[value] }))} />
      <SelectField
        label={t.fields.parent}
        name="parentId"
        defaultValue={entry?.parentId ?? ""}
        placeholder={t.fields.noParent}
        options={roots.filter((root) => root.id !== entry?.id).map((root) => ({ value: root.id, label: `${t.placements[root.placement]} · ${root.label}` }))}
      />
      <SelectField label={t.fields.status} name="status" defaultValue={entry?.status === "hidden" ? "hidden" : "published"} options={(["published", "hidden"] as const).map((value) => ({ value, label: getMessages().admin.status[value] }))} />
    </>
  );
}

export default async function MenusPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("menus", "read");
  const { onglet } = await searchParams;
  const active = onglet === "pied" ? "footer" : onglet === "recherche" ? "search" : onglet === "credit" ? "credit" : "menus";
  const t = text();
  const popular = t.popularSearches;
  const canManage = can(actor.permissions, "menus", "manage");
  const canEditCredit = can(actor.permissions, "credit", "manage") && isSuperAdminActor(actor);
  const [entries, footer, popularSearches] = await Promise.all([contentAdmin.navigation.entries.list(), contentAdmin.navigation.footer(), contentAdmin.popularSearches.list()]);
  const roots = entries.filter((entry) => entry.parentId === null);
  const labelOf = (id: string | null) => entries.find((entry) => entry.id === id)?.label ?? "";

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{t.title}</h1>
        <p className="mt-2 text-small text-muted">{t.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{getMessages().admin.common.readOnly}</ReadOnlyBanner> : null}
      <AdminTabs
        label={t.title}
        active={active}
        tabs={[
          { id: "menus", label: t.tabs.menus, href: "/admin/menus" },
          { id: "footer", label: t.tabs.footer, href: "/admin/menus?onglet=pied" },
          { id: "search", label: t.tabs.search, href: "/admin/menus?onglet=recherche" },
          { id: "credit", label: t.tabs.credit, href: "/admin/menus?onglet=credit" },
        ]}
      />

      {active === "menus" ? (
        <div className="flex flex-col gap-6">
          {canManage ? (
            <ItemPanel summary={<span className="font-semibold">{t.add}</span>}>
              <ActionForm action={saveMenuEntryAction} submitLabel={t.create} resetOnSuccess>
                <EntryFields roots={roots} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {MENU_PLACEMENTS.map((placement) => {
            const inPlacement = entries.filter((entry) => entry.placement === placement);
            const rootsOf = inPlacement.filter((entry) => entry.parentId === null);
            const card = (entry: MenuEntryRecord) => (
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{entry.label}</span>
                    <StatusBadge tone={PUBLICATION_TONES[entry.status]}>{getMessages().admin.status[entry.status === "hidden" ? "hidden" : "published"]}</StatusBadge>
                    <span className="text-caption text-muted">
                      {t.kinds[entry.targetKind]}
                      {entry.parentId ? ` · ${t.subEntry.replace("{label}", labelOf(entry.parentId))}` : ""}
                    </span>
                  </>
                }
              >
                {canManage ? (
                  <>
                    <ActionForm action={saveMenuEntryAction} submitLabel={getMessages().admin.common.save}>
                      <input type="hidden" name="id" value={entry.id} />
                      <EntryFields entry={entry} roots={roots} />
                    </ActionForm>
                    <ActionForm
                      action={deleteMenuEntryAction}
                      submitLabel={t.delete}
                      variant="danger"
                      confirm={{ title: t.deleteTitle.replace("{name}", entry.label), message: t.deleteMessage, confirmLabel: t.delete }}
                    >
                      <input type="hidden" name="id" value={entry.id} />
                    </ActionForm>
                  </>
                ) : null}
              </ItemPanel>
            );
            // The entries of one level are ordered by drag and drop (and with the keyboard); the sub-entries of an
            // entry form their own list, inside it.
            return (
              <section key={placement} aria-labelledby={`placement-${placement}`} className="flex flex-col gap-3">
                <h2 id={`placement-${placement}`} className="font-heading text-h4 font-extrabold uppercase">
                  {t.placements[placement]}
                </h2>
                {rootsOf.length === 0 ? <p className="text-small text-muted">{t.empty}</p> : null}
                {rootsOf.length > 0 ? (
                  <SortableList
                    label={t.placements[placement]}
                    disabled={!canManage}
                    reorder={reorderMenuEntriesAction}
                    items={rootsOf.map((root) => {
                      const children = inPlacement.filter((entry) => entry.parentId === root.id);
                      return {
                        id: root.id,
                        name: root.label,
                        content: (
                          <div className="flex flex-col gap-3">
                            {card(root)}
                            {children.length > 0 ? (
                              <div className="ml-6">
                                <SortableList
                                  label={t.subEntry.replace("{label}", root.label)}
                                  disabled={!canManage}
                                  reorder={reorderMenuEntriesAction}
                                  items={children.map((child) => ({ id: child.id, name: child.label, content: card(child) }))}
                                />
                              </div>
                            ) : null}
                          </div>
                        ),
                      };
                    })}
                  />
                ) : null}
              </section>
            );
          })}
        </div>
      ) : null}

      {active === "footer" ? (
        <ActionForm action={saveFooterAction} submitLabel={t.saveFooter} variant="primary">
          <TextAreaField label={t.fields.presentation} name="presentation" defaultValue={footer.presentation} className="md:col-span-2" />
          <TextField label={t.fields.copyright} name="copyright" defaultValue={footer.copyright} className="md:col-span-2" />
          <CheckboxField name="showAdminAccess" defaultChecked={footer.showAdminAccess} label={t.fields.showAdminAccess} />
          <CheckboxField name="showSocialInMobile" defaultChecked={footer.showSocialInMobile} label={t.fields.showSocialInMobile} />
        </ActionForm>
      ) : null}

      {active === "search" ? (
        <section aria-labelledby="popular-searches" className="flex flex-col gap-4">
          <div className="max-w-prose">
            <h2 id="popular-searches" className="font-heading text-h4 font-extrabold uppercase">
              {popular.title}
            </h2>
            <p className="mt-1 text-small text-muted">{popular.intro.replace("{max}", String(POPULAR_SEARCH_MAX))}</p>
          </div>
          {canManage && popularSearches.length < POPULAR_SEARCH_MAX ? (
            <ItemPanel summary={<span className="font-semibold">{popular.add}</span>}>
              <ActionForm action={addPopularSearchAction} submitLabel={popular.create} resetOnSuccess>
                <TextField label={popular.termLabel} name="term" required maxLength={POPULAR_SEARCH_MAX_LENGTH} hint={popular.termHint.replace("{length}", String(POPULAR_SEARCH_MAX_LENGTH))} />
              </ActionForm>
            </ItemPanel>
          ) : null}
          {canManage && popularSearches.length >= POPULAR_SEARCH_MAX ? <p className="text-small text-muted">{popular.full.replace("{max}", String(POPULAR_SEARCH_MAX))}</p> : null}
          {popularSearches.length === 0 ? <p className="text-small text-muted">{popular.empty}</p> : null}
          {popularSearches.map((row, index) => (
            <ItemPanel key={row.id} summary={<span className="font-semibold">{row.term}</span>}>
              {canManage ? (
                <>
                  <MoveButtons action={movePopularSearchAction} fields={{ id: row.id }} upLabel={`${popular.moveUp} ${row.term}`} downLabel={`${popular.moveDown} ${row.term}`} disableUp={index === 0} disableDown={index === popularSearches.length - 1} />
                  <ActionForm action={renamePopularSearchAction} submitLabel={popular.save}>
                    <input type="hidden" name="id" value={row.id} />
                    <TextField label={popular.termLabel} name="term" defaultValue={row.term} required maxLength={POPULAR_SEARCH_MAX_LENGTH} />
                  </ActionForm>
                  <ActionForm
                    action={removePopularSearchAction}
                    submitLabel={popular.delete}
                    variant="danger"
                    confirm={{ title: popular.deleteTitle.replace("{name}", row.term), message: popular.deleteMessage, confirmLabel: popular.delete }}
                  >
                    <input type="hidden" name="id" value={row.id} />
                  </ActionForm>
                </>
              ) : null}
            </ItemPanel>
          ))}
        </section>
      ) : null}

      {active === "credit" ? (
        <div className="flex flex-col gap-3">
          {!canEditCredit ? <ReadOnlyBanner>{t.creditReadOnly}</ReadOnlyBanner> : null}
          <ActionForm action={saveCreditAction} submitLabel={t.saveCredit} variant="primary">
            <fieldset disabled={!canEditCredit} className="contents">
              <TextField label={t.fields.creditText} name="creditText" defaultValue={footer.creditText} />
              <TextField label={t.fields.creditUrl} name="creditUrl" defaultValue={footer.creditUrl} />
              <CheckboxField name="creditNewTab" defaultChecked={footer.creditNewTab} label={t.fields.creditNewTab} />
            </fieldset>
          </ActionForm>
        </div>
      ) : null}
    </section>
  );
}
