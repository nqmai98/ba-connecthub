export type PendingStudentAction =
  | { type: "follow"; maCLB: number }
  | { type: "favorite"; maSuKien: number };

export function validStudentReturnTo(value: string | null): value is string {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) return false;
  try {
    const url = new URL(value, "https://bav.invalid");
    const path = decodeURIComponent(url.pathname);
    return url.origin === "https://bav.invalid" && !path.startsWith("//") &&
      !/[\\\s]/.test(path) && !/^\/(dang-nhap|admin|clb)/i.test(path);
  } catch {
    return false;
  }
}

export function clearStudentLoginIntent() {
  sessionStorage.removeItem("returnTo");
  sessionStorage.removeItem("pendingAction");
}

export function saveStudentLoginIntent(action?: PendingStudentAction) {
  const returnTo = window.location.pathname + window.location.search;
  if (!validStudentReturnTo(returnTo)) return;
  sessionStorage.setItem("returnTo", returnTo);
  if (action) sessionStorage.setItem("pendingAction", JSON.stringify(action));
  else sessionStorage.removeItem("pendingAction");
}

export function takeStudentReturnTo(): string | null {
  const value = sessionStorage.getItem("returnTo");
  sessionStorage.removeItem("returnTo");
  if (validStudentReturnTo(value)) return value;
  sessionStorage.removeItem("pendingAction");
  return null;
}

// Claim before starting asynchronous work, including React effect re-runs.
export async function replayStudentAction(
  execute: (action: PendingStudentAction) => Promise<unknown>,
) {
  const raw = sessionStorage.getItem("pendingAction");
  if (!raw) return;
  sessionStorage.removeItem("pendingAction");
  let action: PendingStudentAction;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    if ("type" in parsed && parsed.type === "follow" && "maCLB" in parsed &&
      typeof parsed.maCLB === "number" && Number.isSafeInteger(parsed.maCLB) && parsed.maCLB > 0) {
      action = { type: "follow", maCLB: parsed.maCLB };
    } else if ("type" in parsed && parsed.type === "favorite" && "maSuKien" in parsed &&
      typeof parsed.maSuKien === "number" && Number.isSafeInteger(parsed.maSuKien) && parsed.maSuKien > 0) {
      action = { type: "favorite", maSuKien: parsed.maSuKien };
    } else return;
  } catch {
    return;
  }
  await execute(action);
}