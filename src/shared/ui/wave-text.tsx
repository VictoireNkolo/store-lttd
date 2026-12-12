import { cn } from "./cn";

type WaveTextProps = { text: string; className?: string };

// A4 · the text is cut into letters so that a wave can run through it from right to left. The container
// carries the readable text; the letters are hidden from assistive technologies.
export function WaveText({ text, className }: WaveTextProps) {
  const characters = [...text];
  const last = characters.length - 1;
  return (
    <span className={className} aria-label={text}>
      {characters.map((character, index) => (
        <span key={`${index}-${character}`} aria-hidden="true" className={cn("wave-char", character === " " && "whitespace-pre")} style={{ "--i": last - index } as React.CSSProperties}>
          {character === " " ? " " : character}
        </span>
      ))}
    </span>
  );
}
