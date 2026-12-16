import type { SizeGuide } from "../../application/size-guide";
import { SizeGuideTable } from "./size-guide-table";

type SizeGuideContentProps = {
  guide: SizeGuide | null;
  // Free text already rendered by the server from a sanitized document.
  html: string;
  caption?: string;
};

// What a size guide shows, in the product modal and on /guide-des-tailles: its free text, then its table (FO-04 §2, FO-07 §8).
export function SizeGuideContent({ guide, html, caption }: SizeGuideContentProps) {
  return (
    <div className="flex flex-col gap-4">
      {html ? <div className="rich-text text-body text-muted" dangerouslySetInnerHTML={{ __html: html }} /> : null}
      {guide ? <SizeGuideTable guide={guide} caption={caption} /> : null}
    </div>
  );
}
