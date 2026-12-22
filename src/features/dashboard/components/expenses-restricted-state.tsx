import type { AppMessages } from "@/lib/i18n/messages";
import { AdminRestrictedState } from "./admin-restricted-state";

type RestrictedLabels = AppMessages["dashboard"]["expenses"]["restricted"];

/**
 * Synchronous restricted-access card for the corporate expenses views.
 */
export function ExpensesRestrictedState({
  labels,
}: {
  labels: RestrictedLabels;
}) {
  return <AdminRestrictedState labels={labels} scope="expenses" />;
}
