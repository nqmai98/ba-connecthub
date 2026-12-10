import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { PendingStudentAction } from "@/components/student/PendingStudentAction";
import { useStudentLoginRedirect } from "@/lib/use-student-login";
import { saveStudentLoginIntent } from "@/lib/student-login-intent";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), signOut: vi.fn(), success: vi.fn(), error: vi.fn(),
  upsert: vi.fn(), location: "/cau-lac-bo/8?tab=tin-tuc",
  auth: { ready: true, maNguoiDung: "student-id", vaiTro: "SinhVien", biKhoa: false,
    session: { user: { email: "student@hvnh.edu.vn" } } },
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ ...mocks.auth, signOut: mocks.signOut }),
  isSchoolEmail: (email: string) => email.toLowerCase().endsWith("@hvnh.edu.vn"),
  homePath: (role: string) => role === "QuanTriVien" ? "/admin" : role === "DaiDienCLB" ? "/clb" : "/",
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useRouterState: () => mocks.location,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => ({ upsert: (row: unknown, options: unknown) => mocks.upsert(table, row, options) }) },
}));

function Redirect() { useStudentLoginRedirect(); return null; }
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.auth = { ready: true, maNguoiDung: "student-id", vaiTro: "SinhVien", biKhoa: false,
    session: { user: { email: "student@hvnh.edu.vn" } } };
  mocks.location = "/cau-lac-bo/8?tab=tin-tuc";
  mocks.upsert.mockResolvedValue({ error: null });
  window.history.replaceState(null, "", mocks.location);
});
afterEach(cleanup);

describe("Student login redirect and shared mutations", () => {
  it("returns the signed-in student to the page with its search, then follows exactly once", async () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    window.history.replaceState(null, "", "/dang-nhap");
    const login = render(<Redirect />);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/cau-lac-bo/8?tab=tin-tuc", replace: true }));
    login.rerender(<Redirect />);
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    login.unmount();
    const resumed = render(<PendingStudentAction />, { wrapper });
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledTimes(1));
    expect(mocks.upsert).toHaveBeenCalledWith("theo_doi_clb", { MaNguoiDung: "student-id", MaCLB: 8 },
      { onConflict: "MaNguoiDung,MaCLB", ignoreDuplicates: true });
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Đã theo dõi câu lạc bộ"));
    resumed.rerender(<PendingStudentAction />);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it("favorites through the shared mutation with conflict-ignore instead of inserting duplicates", async () => {
    sessionStorage.setItem("pendingAction", JSON.stringify({ type: "favorite", maSuKien: 12 }));
    render(<PendingStudentAction />, { wrapper });
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith("yeu_thich_su_kien",
      { MaNguoiDung: "student-id", MaBaiDang: 12 }, { onConflict: "MaNguoiDung,MaBaiDang", ignoreDuplicates: true }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Đã lưu sự kiện vào lịch cá nhân"));
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it("waits until the student has left the login page", async () => {
    mocks.location = "/dang-nhap";
    sessionStorage.setItem("pendingAction", JSON.stringify({ type: "follow", maCLB: 8 }));
    render(<PendingStudentAction />, { wrapper });
    await act(async () => {});
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("pendingAction")).not.toBeNull();
  });

  it.each(["locked", "wrong-domain"])("clears all intent and signs out on %s", async (reason) => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    if (reason === "locked") mocks.auth.biKhoa = true;
    else mocks.auth.session.user.email = "student@example.com";
    render(<Redirect />);
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledTimes(1));
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("returnTo")).toBeNull();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it("clears intent when Google returns an error without redirecting", () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    window.history.replaceState(null, "", "/dang-nhap?error=access_denied");
    render(<Redirect />);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("returnTo")).toBeNull();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it.each(["DaiDienCLB", "QuanTriVien"])("keeps the existing home for %s and never replays student actions", async (role) => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    mocks.auth.vaiTro = role;
    render(<Redirect />);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: role === "DaiDienCLB" ? "/clb" : "/admin", replace: true });
    render(<PendingStudentAction />, { wrapper });
    await act(async () => {});
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });
});