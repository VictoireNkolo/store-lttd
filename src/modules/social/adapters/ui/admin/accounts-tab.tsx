import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";
import type { SocialAccount } from "../../../application/social";
import { moveAccountAction, saveAccountAction } from "../../in/next/social-actions";
import { ConnectButton } from "./connect-button";

// Networks that will connect by OAuth once the Meta application exists (decision D11): they show the "Connecter" button.
const CONNECTABLE = new Set<SocialAccount["network"]>(["facebook", "instagram", "tiktok"]);

function Fields({ account }: { account: SocialAccount }) {
  const text = getMessages().social.admin.accounts;
  return (
    <>
      <input type="hidden" name="id" value={account.id} />
      <TextField label={text.name} name="name" maxLength={80} defaultValue={account.name} />
      <TextField label={text.url} name="url" type="url" inputMode="url" maxLength={500} defaultValue={account.url} hint={text.urlHint} />
      <CheckboxField name="showOnSite" defaultChecked={account.showOnSite} label={text.showOnSite} className="md:col-span-2" />
    </>
  );
}

// BO-08 §1: accounts of the brand. Editing belongs to socialAccounts (manage); the other roles read.
export function AccountsTab({ accounts, canManage }: { accounts: SocialAccount[]; canManage: boolean }) {
  const text = getMessages().social;
  const t = text.admin.accounts;
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-small text-muted">{t.intro}</p>
      {canManage ? null : <ReadOnlyBanner>{t.readOnly}</ReadOnlyBanner>}
      <ul className="flex flex-col gap-3">
        {accounts.map((account, index) => {
          const label = text.networks[account.network];
          const shown = account.showOnSite && account.url !== "";
          return (
            <li key={account.id} data-account={account.network}>
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{label}</span>
                    <span className="text-small text-muted">{account.name || t.noUrl}</span>
                    <StatusBadge tone={shown ? "success" : "outline"}>{shown ? t.visible : t.hidden}</StatusBadge>
                    <StatusBadge tone="neutral">{t.manual}</StatusBadge>
                  </>
                }
              >
                {canManage ? (
                  <>
                    <ActionForm action={saveAccountAction} submitLabel={t.save}>
                      <Fields account={account} />
                    </ActionForm>
                    <div className="flex flex-wrap items-start gap-3">
                      {index > 0 ? (
                        <ActionForm action={moveAccountAction} submitLabel={t.moveUp} fieldsClassName="contents">
                          <input type="hidden" name="id" value={account.id} />
                          <input type="hidden" name="direction" value="up" />
                        </ActionForm>
                      ) : null}
                      {index < accounts.length - 1 ? (
                        <ActionForm action={moveAccountAction} submitLabel={t.moveDown} fieldsClassName="contents">
                          <input type="hidden" name="id" value={account.id} />
                          <input type="hidden" name="direction" value="down" />
                        </ActionForm>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <fieldset disabled className="grid gap-4 md:grid-cols-2">
                    <Fields account={account} />
                  </fieldset>
                )}
                {canManage && CONNECTABLE.has(account.network) ? <ConnectButton networkLabel={label} /> : null}
              </ItemPanel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
