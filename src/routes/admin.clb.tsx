import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

/**
 * Trang Quản lý CLB đã gộp vào Quản lý tài khoản (mục "Câu lạc bộ").
 * Giữ đường dẫn cũ để các liên kết cũ và thông báo "Yêu cầu cấp lại mật khẩu" vẫn mở đúng chỗ.
 */
export const Route = createFileRoute("/admin/clb")({
  validateSearch: z.object({
    q: z.string().optional(),
    khoi: z.enum(["DoanThanhNien", "HoiSinhVien", "ChuaPhanLoai"]).optional(),
    nhom: z.coerce.number().int().optional(),
    capLai: z.string().optional(),
    email: z.string().optional(),
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/tai-khoan", search: { ...search, loai: "clb" }, replace: true } as never);
  },
});
