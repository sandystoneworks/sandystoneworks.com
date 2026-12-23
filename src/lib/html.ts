/**
 * Identity template tag: returns the interpolated string unchanged. It exists so editors
 * (lit-plugin, es6-string-html, etc.) syntax-highlight HTML in template literals.
 * It does not escape values — use `escapeHtml()` for untrusted text.
 */
export const html = (strings: TemplateStringsArray, ...values: unknown[]): string =>
  String.raw({ raw: strings }, ...values);
