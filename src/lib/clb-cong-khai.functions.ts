import { createServerFn } from "@tanstack/react-start";

/**
 * Mã các CLB đã được cấp tài khoản Đại diện CLB đang hoạt động.
 * Sinh viên / khách không đọc được bảng nguoi_dung (RLS) nên tra ở máy chủ;
 * chỉ trả về danh sách mã CLB, không lộ thông tin tài khoản.
 */
export const maCLBCoTaiKhoan = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("nguoi_dung")
    .select("MaCLB")
    .not("MaCLB", "is", null)
    .eq("TrangThaiTaiKhoan", "HoatDong");
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map((r) => r.MaCLB as number))];
});
