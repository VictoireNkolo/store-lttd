import type { Metadata } from "next";
import { HomePage } from "@/modules/content/adapters/ui/storefront/home/home-page";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { OrganizationJsonLd } from "@/modules/seo/adapters/ui/organization-json-ld";

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({ path: "/" });
}

// Home page (docs/front-office/02): its sections, their order and their texts come from the admin.
export default function Home() {
  return (
    <>
      <OrganizationJsonLd />
      <HomePage />
    </>
  );
}
