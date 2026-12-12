import { isOrderable } from "./variants";

export type PublicationIssue =
  | { code: "missingImage" }
  | { code: "missingPrice" }
  | { code: "missingCategory"; typeId: string; typeName: string }
  | { code: "noAvailableVariant" };

export type PublicationCandidate = {
  imageCount: number;
  basePrice: number;
  categoryTypeIds: string[];
  variants: { enabled: boolean; stock: number }[];
};

export type RequiredType = { id: string; name: string };

// Checked on the server before any publication (CDC 15.4, BO-05.4).
export function checkPublication(product: PublicationCandidate, requiredTypes: RequiredType[]): PublicationIssue[] {
  const issues: PublicationIssue[] = [];
  if (product.imageCount < 1) issues.push({ code: "missingImage" });
  if (!Number.isInteger(product.basePrice) || product.basePrice <= 0) issues.push({ code: "missingPrice" });
  for (const type of requiredTypes) {
    if (!product.categoryTypeIds.includes(type.id)) issues.push({ code: "missingCategory", typeId: type.id, typeName: type.name });
  }
  if (!product.variants.some(isOrderable)) issues.push({ code: "noAvailableVariant" });
  return issues;
}
