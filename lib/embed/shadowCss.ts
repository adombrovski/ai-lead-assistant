/**
 * Adapts Tailwind's output for a shadow root on someone else's page:
 * - rem -> px (16px), so the host's root font size can't shrink or grow the widget;
 * - @property rules -> plain defaults on :host and every element, because
 *   browsers ignore @property inside a shadow root and Tailwind's shadow, ring
 *   and transform utilities rely on those initial values.
 */
const PROPERTY = /@property\s+(--[\w-]+)\s*\{([^}]*)\}/g;
const QUOTED = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/;
const REM = /(-?(?:\d+\.?\d*|\.\d+))rem\b/g;
// A declaration block: the text between "{" and the "}" that closes it, with no nested "{".
const DECLARATIONS = /\{([^{}]*)\}/g;

function px(value: string): string {
  return `${Number((parseFloat(value) * 16).toFixed(4))}px`;
}

// Only values change: selectors such as .h-\[calc\(100dvh-7rem\)\] keep their escaped rem.
function convertValues(declarations: string): string {
  return declarations
    .split(QUOTED)
    .map((part, i) =>
      i % 2 === 1 ? part : part.replace(REM, (_, n: string) => px(n)),
    )
    .join("");
}

export function toShadowCss(css: string): string {
  const defaults: string[] = [];
  const withoutProperties = css.replace(
    PROPERTY,
    (_, name: string, body: string) => {
      const initial = /initial-value\s*:\s*([^;]+)/.exec(body)?.[1]?.trim();
      defaults.push(`${name}:${initial ?? "initial"}`);
      return "";
    },
  );

  const converted = withoutProperties.replace(
    DECLARATIONS,
    (_, body: string) => `{${convertValues(body)}}`,
  );

  return defaults.length
    ? `:host,*,::before,::after{${defaults.join(";")}}${converted}`
    : converted;
}
