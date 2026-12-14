import { Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";

type RewardMediaProps = {
  photo: MediaView;
  year: number;
  sizes: string;
  // Square on the page, 4:5 elsewhere: the parent decides the width, this sets the ratio.
  ratio?: "square" | "portrait";
  className?: string;
};

const SPARKS = [
  { x: "14%", y: "24%", delay: "0s" },
  { x: "38%", y: "12%", delay: "0.7s" },
  { x: "66%", y: "30%", delay: "1.3s" },
  { x: "82%", y: "14%", delay: "1.9s" },
  { x: "52%", y: "46%", delay: "2.3s" },
] as const;

// Photo of an award (docs/commun/03 `RewardMedia`): a light neutral dark filter, the same in both themes
// (`.reward-media` in storefront.css), and the "gold prize" effect A9, which the admin can switch off
// (`data-anim~="gold"`) and which `prefers-reduced-motion` removes. The effect is decorative.
export function RewardMedia({ photo, year, sizes, ratio = "square", className }: RewardMediaProps) {
  const text = getMessages().homePage.story;
  return (
    <div className={cn("reward-media relative w-full overflow-hidden rounded-s bg-surface-2", ratio === "square" ? "aspect-square" : "aspect-4-5", className)}>
      <MediaImage media={photo} sizes={sizes} />
      <span className="award-fx" aria-hidden="true">
        <span className="award-fx__shine" />
        {SPARKS.map((spark) => (
          <span key={spark.x} className="award-fx__spark" style={{ "--x": spark.x, "--y": spark.y, "--d": spark.delay } as CSSProperties} />
        ))}
        <span className="award-fx__medal">
          <span className="award-fx__ring" />
          <Trophy size={32} strokeWidth={2} />
          <span className="award-fx__label">{text.laureate.replace("{year}", String(year))}</span>
        </span>
      </span>
    </div>
  );
}
