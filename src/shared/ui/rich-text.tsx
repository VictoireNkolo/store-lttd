import { richDocToHtml, sanitizeRichDoc } from "@/shared/kernel/rich-text";
import { cn } from "./cn";

// The HTML is produced by our own renderer from a sanitized document: text is escaped and only allow-listed tags exist.
export function RichText({ doc, className }: { doc: unknown; className?: string }) {
  const html = richDocToHtml(sanitizeRichDoc(doc));
  if (!html) return null;
  return <div className={cn("rich-text", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
