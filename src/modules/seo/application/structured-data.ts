// schema.org markup of the public pages (docs/commun/05 §2). Plain objects: the entry point serializes them.

export type Crumb = { label: string; path?: string };

export type OrganizationFacts = {
  origin: string;
  name: string;
  motto: string;
  // Relative or absolute address of the logo.
  logoUrl: string;
  telephone: string;
  email: string;
  address: string;
  sameAs: string[];
};

function absolute(origin: string, address: string): string {
  return /^https?:\/\//.test(address) ? address : `${origin}${address}`;
}

export function organizationSchema(facts: OrganizationFacts): Record<string, unknown> {
  const contactPoint = facts.telephone || facts.email ? { "@type": "ContactPoint", contactType: "customer service", ...(facts.telephone ? { telephone: facts.telephone } : {}), ...(facts.email ? { email: facts.email } : {}) } : null;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: facts.name,
    url: `${facts.origin}/`,
    ...(facts.motto ? { slogan: facts.motto } : {}),
    ...(facts.logoUrl ? { logo: absolute(facts.origin, facts.logoUrl) } : {}),
    ...(facts.address ? { address: { "@type": "PostalAddress", streetAddress: facts.address } } : {}),
    ...(contactPoint ? { contactPoint } : {}),
    ...(facts.sameAs.length > 0 ? { sameAs: facts.sameAs } : {}),
  };
}

// The last crumb is the current page: it has no address.
export function breadcrumbSchema(origin: string, crumbs: Crumb[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.path ? { item: `${origin}${crumb.path}` } : {}),
    })),
  };
}
