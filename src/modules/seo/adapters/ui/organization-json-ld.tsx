import { settings } from "@/composition-root";
import { appOrigin } from "@/shared/http/app-origin";
import { organizationSchema } from "../../application/structured-data";
import { JsonLd } from "./json-ld";

// `Organization` markup of the home page, from the identity and contact settings (nothing in the component).
export async function OrganizationJsonLd() {
  const [identity, contact] = await Promise.all([settings.reader.get("identity"), settings.reader.get("contactDetails")]);
  return (
    <JsonLd
      data={organizationSchema({
        origin: appOrigin(),
        name: identity.shopName,
        motto: identity.brandMotto,
        logoUrl: identity.logoDarkUrl,
        telephone: contact.phone,
        email: contact.email,
        address: contact.address,
        sameAs: [],
      })}
    />
  );
}
