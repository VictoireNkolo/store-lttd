import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { setStorefrontOnlineAction } from "../in/next/settings-actions";

// Quick switch of the maintenance mode (decision of 17 Dec 2026), shown to the Super administrator only; the action
// checks the role again on the server.
export function StorefrontSwitch({ offline }: { offline: boolean }) {
  const text = getMessages().adminShell.storefrontSwitch;
  const confirm = offline ? text.onlineConfirm : text.offlineConfirm;
  return (
    <div className="flex flex-col gap-2" data-testid="storefront-switch">
      <StatusBadge tone={offline ? "danger" : "success"}>{offline ? text.offline : text.online}</StatusBadge>
      <ActionButton
        action={setStorefrontOnlineAction}
        label={offline ? text.bringOnline : text.takeOffline}
        fields={{ online: offline ? "true" : "false" }}
        variant={offline ? "outline" : "danger"}
        confirm={confirm}
      />
    </div>
  );
}
