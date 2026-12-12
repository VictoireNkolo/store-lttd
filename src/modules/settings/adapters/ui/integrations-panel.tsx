import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";
import type { IntegrationView } from "../../application/integrations";
import { saveIntegrationAction } from "../in/next/settings-actions";

// Application credentials of the social networks (decision D11). The secret is never sent back to the browser:
// the field stays empty and only says whether a secret is configured.
export function IntegrationsPanel({ integrations }: { integrations: IntegrationView[] }) {
  const text = getMessages().admin.settings;
  const labels = text.integrations;

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-prose text-small text-muted">{labels.intro}</p>
      <ul className="flex flex-col gap-3" aria-label={text.tabs.integrations}>
        {integrations.map((integration) => {
          const provider = labels.providers[integration.provider];
          return (
            <li key={integration.provider}>
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{provider.title}</span>
                    <StatusBadge tone={integration.secretConfigured ? "success" : "neutral"}>
                      {integration.secretConfigured ? labels.configured : labels.notConfigured}
                    </StatusBadge>
                  </>
                }
              >
                <ActionForm action={saveIntegrationAction} submitLabel={text.save}>
                  <input type="hidden" name="provider" value={integration.provider} />
                  <TextField label={provider.identifier} name="identifier" defaultValue={integration.identifier} autoComplete="off" />
                  <TextField
                    label={provider.secret}
                    name="secret"
                    type="password"
                    autoComplete="new-password"
                    placeholder={integration.secretConfigured ? "••••••••" : undefined}
                    hint={integration.secretConfigured ? labels.secretConfiguredHint : labels.secretEmptyHint}
                  />
                </ActionForm>
                <p className="text-small text-muted">{labels.clearHint}</p>
              </ItemPanel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
