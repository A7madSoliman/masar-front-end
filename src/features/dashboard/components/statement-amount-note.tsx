import type { ReactNode } from "react";
import { fillTemplate } from "../model/format";

const AMOUNT_PLACEHOLDER = "{amount}";

/**
 * Interpolates a statement note template containing `{amount}` and `{count}`
 * while isolating the currency value in an LTR `<bdi>` element for RTL prose.
 */
export function renderStatementAmountNote(
  template: string,
  amount: string,
  count: string,
): ReactNode {
  const index = template.indexOf(AMOUNT_PLACEHOLDER);
  if (index === -1) {
    return fillTemplate(template, { amount, count });
  }
  const before = fillTemplate(template.slice(0, index), { count });
  const after = fillTemplate(
    template.slice(index + AMOUNT_PLACEHOLDER.length),
    { count },
  );
  return (
    <>
      {before}
      <bdi dir="ltr">{amount}</bdi>
      {after}
    </>
  );
}
