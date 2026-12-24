/**
 * Visor de sete segmentos desenhado em SVG.
 * Aceita algarismos, vírgula e dois-pontos: "0,00427", "00:31".
 */
const DIGIT_WIDTH = 60;
const HEIGHT = 104;
const GAP = 13;
const COMMA_WIDTH = 8;
const COLON_WIDTH = 12;
const THICKNESS = 11.5;
const JOINT = 1.4;
const SLANT = 6;
const SLANT_SHIFT = HEIGHT * Math.tan((SLANT * Math.PI) / 180);

const LEFT = 7;
const RIGHT = DIGIT_WIDTH - 7;
const TOP = 7;
const MIDDLE = HEIGHT / 2;
const BOTTOM = HEIGHT - 7;

const half = THICKNESS / 2;

const horizontal = (y: number) => {
  const a = LEFT + JOINT;
  const b = RIGHT - JOINT;
  return `${a},${y} ${a + half},${y - half} ${b - half},${y - half} ${b},${y} ${b - half},${y + half} ${a + half},${y + half}`;
};

const vertical = (x: number, from: number, to: number) => {
  const a = from + JOINT;
  const b = to - JOINT;
  return `${x},${a} ${x + half},${a + half} ${x + half},${b - half} ${x},${b} ${x - half},${b - half} ${x - half},${a + half}`;
};

const SEGMENTS: Record<string, string> = {
  a: horizontal(TOP),
  b: vertical(RIGHT, TOP, MIDDLE),
  c: vertical(RIGHT, MIDDLE, BOTTOM),
  d: horizontal(BOTTOM),
  e: vertical(LEFT, MIDDLE, BOTTOM),
  f: vertical(LEFT, TOP, MIDDLE),
  g: horizontal(MIDDLE),
};

const GLYPHS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  t: "defg",
  " ": "",
};

const widthOf = (char: string) =>
  char === "," ? COMMA_WIDTH : char === ":" ? COLON_WIDTH : DIGIT_WIDTH;

type Props = { value: string; className?: string };

export function SegmentDisplay({ value, className }: Props) {
  let cursor = 0;
  const cells = [...value].map((char) => {
    const x = cursor;
    cursor += widthOf(char) + GAP;
    return { char, x };
  });
  const width = cursor - GAP + SLANT_SHIFT;

  return (
    <svg
      viewBox={`0 0 ${width.toFixed(1)} ${HEIGHT}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={`translate(${SLANT_SHIFT.toFixed(2)} 0) skewX(-${SLANT})`}>
        <g className="led-apagado">
          {cells.map(({ char, x }, i) =>
            char === "," || char === ":" ? null : (
              <g key={i} transform={`translate(${x} 0)`}>
                {Object.entries(SEGMENTS).map(([name, points]) =>
                  GLYPHS[char]?.includes(name) ? null : <polygon key={name} points={points} />,
                )}
              </g>
            ),
          )}
        </g>
        <g className="led-aceso">
          {cells.map(({ char, x }, i) => {
            if (char === ",") {
              return <path key={i} d={`M${x - 2},${BOTTOM - 7} h12 v9 l-6,11 h-6 z`} />;
            }
            if (char === ":") {
              return (
                <g key={i} transform={`translate(${x} 0)`}>
                  <rect y="30" width="12" height="12" rx="1.5" />
                  <rect y="64" width="12" height="12" rx="1.5" />
                </g>
              );
            }
            return (
              <g key={i} transform={`translate(${x} 0)`}>
                {[...(GLYPHS[char] ?? "")].map((name) => (
                  <polygon key={name} points={SEGMENTS[name]} />
                ))}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}
