/**
 * Strict CSS colour validation (`FR-1.2`, `NFR-S1`, `[NS8]`).
 *
 * Accepts only a hex triplet/short hex, `rgb()`/`rgba()`, `hsl()`/`hsla()` or a
 * CSS named colour. Everything a style value could use to become code, a fetch or
 * a declaration break is rejected before it can reach an attribute.
 */

/** The 148 CSS named colours plus the two system keywords we accept. */
export const NAMED_COLORS: ReadonlySet<string> = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black " +
    "blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite " +
    "forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
    "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon " +
    "lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue " +
    "lightyellow lime limegreen linen magenta maroon mediumaquamarine " +
    "mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue " +
    "mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream " +
    "mistyrose moccasin navajowhite navy oldlace olive olivedrab orange " +
    "orangered orchid palegoldenrod palegreen paleturquoise palevioletred " +
    "papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red " +
    "rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell " +
    "sienna silver skyblue slateblue slategray slategrey snow springgreen " +
    "steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke " +
    "yellow yellowgreen transparent currentcolor"
  ).split(" "),
);

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const RGB =
  /^rgba?\(\s*\d{1,3}%?\s*(?:,\s*\d{1,3}%?\s*){2}(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;

const HSL =
  /^hsla?\(\s*-?\d+(?:\.\d+)?(?:deg|grad|rad|turn)?\s*(?:,\s*\d{1,3}%\s*){2}(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;

/** Fragments that make a value a declaration break, code, or a network fetch. */
const FORBIDDEN_FRAGMENTS: readonly string[] = [
  "url(",
  "expression(",
  "@import",
  ";",
  "<",
  ">",
  "{",
  "}",
  "\\",
  '"',
  "'",
  "`",
  "/*",
  "*/",
  "!",
  "$",
  "&",
  ":",
];

const MAX_LENGTH = 100;

/**
 * @returns the trimmed value when it is a safe CSS colour, otherwise `null`.
 *
 * The original spelling (including case) survives so an HTML round-trip does not
 * gratuitously rewrite `#00FF00` or `Red`.
 */
export function normalizeCssColor(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_LENGTH) {
    return null;
  }
  for (const character of trimmed) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) {
      return null;
    }
  }
  const lower = trimmed.toLowerCase();
  for (const fragment of FORBIDDEN_FRAGMENTS) {
    if (lower.includes(fragment)) {
      return null;
    }
  }
  if (HEX.test(trimmed) || RGB.test(trimmed) || HSL.test(trimmed)) {
    return trimmed;
  }
  return NAMED_COLORS.has(lower) ? trimmed : null;
}

/** Type guard so a CSS value can flow into a mark attribute. */
export function isCssColor(value: unknown): value is string {
  return normalizeCssColor(value) !== null;
}
