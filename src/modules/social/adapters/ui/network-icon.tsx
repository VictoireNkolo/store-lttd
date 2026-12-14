import type { SocialNetwork } from "../../application/social";

type NetworkIconProps = { network: SocialNetwork; size?: number };

// Brand glyphs drawn with the 2 px stroke of the charter (the icon set of the project has no brand icons).
const GLYPHS: Record<SocialNetwork, React.ReactNode> = {
  facebook: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8.5A.5.5 0 0 1 14 8Z" />,
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  tiktok: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.3 2.6 2 4.4 5 4.6" />,
  youtube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5Z" />
    </>
  ),
  x: <path d="m4 4 16 16M20 4 4 20" />,
  whatsappChannel: (
    <>
      <path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3Z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2Z" />
    </>
  ),
};

export function NetworkIcon({ network, size = 22 }: NetworkIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {GLYPHS[network]}
    </svg>
  );
}
