import type { EmailNode } from "./email-template.mjs";
import type { EmailStyleName } from "./email-styles";

const VOID_TAGS = new Set(["img", "br", "hr", "meta", "link", "input"]);

interface NodeWithExtras extends EmailNode {
  slot?: string;
}

export interface RenderTreeOptions {
  slots: Record<string, string>;
  styleFor: (name: EmailStyleName) => string;
  escape: (value: string) => string;
}

/** Serialize a shared email tree node to HTML for email clients (inline styles, no editor attrs). */
export function renderEmailTree(
  node: EmailNode | string | number | null | undefined,
  options: RenderTreeOptions,
): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string" || typeof node === "number") {
    return options.escape(String(node));
  }
  const current = node as NodeWithExtras;
  if (current.slot) return options.slots[current.slot] ?? "";

  const attrs: Record<string, string | number | undefined> = {
    ...(current.attrs ?? {}),
  };
  if (current.style) attrs.style = options.styleFor(current.style);

  const attrString = Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([name, value]) => ` ${name}="${options.escape(String(value))}"`)
    .join("");

  if (VOID_TAGS.has(current.tag)) return `<${current.tag}${attrString} />`;

  const children = (current.children ?? [])
    .map((child) => renderEmailTree(child as EmailNode | string, options))
    .join("");

  return `<${current.tag}${attrString}>${children}</${current.tag}>`;
}
