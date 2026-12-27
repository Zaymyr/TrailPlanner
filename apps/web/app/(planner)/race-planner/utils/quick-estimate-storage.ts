/** Inputs of the last account-free estimate, kept for the browser session so the planner does not ask them again. */
export const QUICK_ESTIMATE_STORAGE_KEY = "runner.quickEstimate";

export type StoredQuickEstimateInputs = { flatPaceMinPerKm: number | null; utmbIndex: number | null };

export function readStoredQuickEstimateInputs(): StoredQuickEstimateInputs | null {
  try {
    const raw = window.sessionStorage.getItem(QUICK_ESTIMATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredQuickEstimateInputs>;
    return {
      flatPaceMinPerKm: typeof parsed.flatPaceMinPerKm === "number" ? parsed.flatPaceMinPerKm : null,
      utmbIndex: typeof parsed.utmbIndex === "number" ? parsed.utmbIndex : null,
    };
  } catch {
    return null;
  }
}

export function storeQuickEstimateInputs(inputs: StoredQuickEstimateInputs): void {
  try {
    window.sessionStorage.setItem(QUICK_ESTIMATE_STORAGE_KEY, JSON.stringify(inputs));
  } catch {
    // Storage is a convenience only.
  }
}
