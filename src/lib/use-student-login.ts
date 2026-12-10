import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { homePath, isSchoolEmail, useAuth } from "@/lib/auth";
import { clearStudentLoginIntent, takeStudentReturnTo } from "@/lib/student-login-intent";

export const DOMAIN_ERR = "Chỉ chấp nhận email trường có đuôi @hvnh.edu.vn";

/**
 * Xử lý sau khi sinh viên đăng nhập Google (Google quay về /dang-nhap):
 * báo lỗi nếu bị từ chối, chặn email ngoài trường, chặn tài khoản bị khóa
 * (TrangThaiTaiKhoan = 'BiKhoa'), rồi chuyển về trang chủ đúng vai trò.
 */
export function useStudentLoginRedirect() {
  const navigate = useNavigate();
  const { ready, maNguoiDung, vaiTro, biKhoa, signOut, session } = useAuth();
  const handledUser = useRef<string | null>(null);
  const failedOAuth = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search + "&" + window.location.hash.slice(1),
    );
    if (params.get("error_description") || params.get("error")) {
      failedOAuth.current = true;
      clearStudentLoginIntent();
      toast.error(DOMAIN_ERR + ". Tài khoản Google bạn chọn không được phép truy cập.");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!ready || !maNguoiDung || failedOAuth.current || handledUser.current === maNguoiDung) return;
    handledUser.current = maNguoiDung;
    const mail = session?.user.email ?? "";
    if (!isSchoolEmail(mail) && vaiTro === "SinhVien") {
      clearStudentLoginIntent();
      toast.error(DOMAIN_ERR + ". Tài khoản " + (mail || "này") + " không thể đăng nhập.");
      signOut();
      return;
    }
    if (biKhoa) {
      clearStudentLoginIntent();
      toast.error("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.");
      signOut();
      return;
    }
    const returnTo = vaiTro === "SinhVien" ? takeStudentReturnTo() : null;
    if (vaiTro !== "SinhVien") clearStudentLoginIntent();
    navigate({ to: returnTo ?? homePath(vaiTro), replace: true });
  }, [ready, maNguoiDung, vaiTro, biKhoa, session, signOut, navigate]);
}
