import Image from "next/image";
import { cn } from "./cn";

type BrandLogoProps = { alt: string; className?: string; priority?: boolean };

// White logo on the dark theme, black logo on the light theme (charter rule 8).
export function BrandLogo({ alt, className, priority }: BrandLogoProps) {
  return (
    <>
      <Image src="/brand/ltdd-logo-white.svg" alt={alt} width={136} height={90} priority={priority} className={cn("only-dark-theme h-auto", className)} />
      <Image src="/brand/ltdd-logo-black.svg" alt={alt} width={136} height={90} priority={priority} className={cn("only-light-theme h-auto", className)} />
    </>
  );
}
