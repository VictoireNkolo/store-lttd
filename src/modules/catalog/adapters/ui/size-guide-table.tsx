import { getMessages } from "@/shared/i18n/messages";
import type { SizeGuide } from "../../application/size-guide";

// Measurements table of a size chart, shared by the product modal and /guide-des-tailles (FO-04 §2, FO-07 §8).
export function SizeGuideTable({ guide, caption }: { guide: SizeGuide; caption?: string }) {
  const text = getMessages().product;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-small">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            <th scope="col" className="p-2 text-left font-heading text-caption uppercase tracking-widest text-muted">
              {text.sizeGuideSize}
            </th>
            {guide.columns.map((column, index) => (
              <th key={index} scope="col" className="p-2 text-center font-heading text-caption uppercase tracking-widest text-muted">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {guide.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-border">
              <th scope="row" className="p-2 text-left font-body font-semibold">
                {row.label}
              </th>
              {row.values.map((value, position) => (
                <td key={position} className="p-2 text-center tabular-nums">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
