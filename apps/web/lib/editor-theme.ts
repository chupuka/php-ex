/**
 * Тема Monaco для `php-ex`, собранная из CSS-токенов страницы (§ TUI).
 *
 * Вызывается в браузере в `beforeMount`: `getComputedStyle(document.documentElement)`
 * уже видит и `:root` из tokens.css/home-tui.css, и локальные переопределения.
 * На сервере/в SSR возвращаются те же значения, что зашиты в CSS, — fallback
 * не ломает отрисовку и не использует `window`/`document` вне браузера.
 */

type ThemeColorId = string;

type StandaloneThemeData = {
  base: "vs-dark";
  inherit: boolean;
  rules: Array<{ token: string; foreground: string; fontStyle?: string }>;
  colors: Record<ThemeColorId, string>;
};

/** Значения токенов по умолчанию — pinned TUI (home-tui.css) и базовая палитра. */
const CSS_FALLBACKS: Record<string, string> = {
  "--ht-bg": "#0b0e14",
  "--ht-panel": "#10141d",
  "--ht-panel-hover": "#161c28",
  "--ht-line": "#2a3140",
  "--ht-line-soft": "#1e2532",
  "--ht-ink": "#e8ecf4",
  "--ht-muted": "#a6b2c4",
  "--ht-faint": "#8794a8",
  "--ht-cyan": "#5ad6ee",
  "--ide-muted": "#a6adcf",
  "--php-bright": "#8b8fd9",
  "--cyan": "#3ee0ff",
  "--magenta": "#e86bff",
  "--lime": "#9be830",
  "--runtime": "#ff9e64",
  "--warning": "#ffb224",
};

/** Читает один CSS custom property, возвращая fallback при SSR/пустом значении. */
function token(name: string): string {
  if (typeof document === "undefined") return CSS_FALLBACKS[name] ?? "";
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || (CSS_FALLBACKS[name] ?? "");
}

/** CSS-цвет (`#rgb`, `#rrggbb`, `rgb(...)`) в формат Monaco `RRGGBB` для token rules. */
function foreground(name: string): string {
  const value = token(name);
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return value
      .slice(1)
      .split("")
      .map((digit) => digit + digit)
      .join("")
      .toUpperCase();
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.slice(1).toUpperCase();

  const match = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (match) {
    return match
      .slice(1, 4)
      .map((part) => Number(part).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return value.replace(/^#/, "").toUpperCase();
}

/** CSS-цвет в формат Monaco `#RRGGBB(AA)` для editor colors. */
function color(name: string, fallback: string): string {
  const value = token(name);
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return value;
  // Monaco парсит rgb()/rgba() сам; hex-значения передаются как есть.
  if (/^rgba?\(/i.test(value)) return value;
  return fallback;
}

/**
 * Собирает `IStandaloneThemeData` для `monaco.editor.defineTheme("php-ex", …)`.
 * Хром editor берётся из TUI-палитры, подсветка синтаксиса — из общих
 * PHP-токенов: комментарий приглушён, строка — lime, переменная — TUI cyan
 * (с fallback на общий cyan), keyword — magenta, predefined — `--php-bright`
 * (через `--color-php-bright` → `--ide-bright` в tokens.css).
 */
export function phpExMonacoTheme(): StandaloneThemeData {
  const panel = color("--ht-panel", CSS_FALLBACKS["--ht-panel"]);
  const ink = color("--ht-ink", CSS_FALLBACKS["--ht-ink"]);
  const faint = color("--ht-faint", CSS_FALLBACKS["--ht-faint"]);
  const cyan = color("--ht-cyan", CSS_FALLBACKS["--ht-cyan"]);
  const hover = color("--ht-panel-hover", CSS_FALLBACKS["--ht-panel-hover"]);

  return {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: foreground("--ide-muted"), fontStyle: "italic" },
      { token: "string", foreground: foreground("--lime") },
      { token: "variable", foreground: foreground("--ht-cyan") || foreground("--cyan") },
      { token: "keyword", foreground: foreground("--magenta") },
      { token: "number", foreground: foreground("--runtime") },
      { token: "predefined", foreground: foreground("--php-bright") },
      { token: "tag", foreground: foreground("--warning") },
    ],
    colors: {
      "editor.background": panel,
      "editor.foreground": ink,
      "editorLineNumber.foreground": faint,
      "editorCursor.foreground": cyan,
      "editor.selectionBackground": hover,
      "editor.lineHighlightBackground": hover,
    },
  };
}
