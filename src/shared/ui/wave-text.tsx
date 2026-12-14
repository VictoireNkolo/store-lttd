import type { CSSProperties } from "react";

type WaveTextProps = { text: string; className?: string };

// A4 · the text is cut into letters so that a wave can run through it from right to left. The container
// carries the readable text; the letters are hidden from assistive technologies. Letters are grouped by word so
// that a line never breaks inside a word.
export function WaveText({ text, className }: WaveTextProps) {
  const last = [...text].length - 1;
  let position = 0;
  const words = text.split(/( )/).map((word, wordIndex) => {
    const start = position;
    position += [...word].length;
    if (word === " ") {
      return (
        <span key={`space-${wordIndex}`} aria-hidden="true" className="wave-char whitespace-pre" style={{ "--i": last - start } as CSSProperties}>
          {" "}
        </span>
      );
    }
    return (
      <span key={`${wordIndex}-${word}`} aria-hidden="true" className="inline-block whitespace-nowrap">
        {[...word].map((character, index) => (
          <span key={`${index}-${character}`} className="wave-char" style={{ "--i": last - (start + index) } as CSSProperties}>
            {character}
          </span>
        ))}
      </span>
    );
  });
  return (
    <span className={className} aria-label={text}>
      {words}
    </span>
  );
}
