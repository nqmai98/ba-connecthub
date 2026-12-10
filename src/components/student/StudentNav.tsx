import { laEmailNoiBo } from "@/lib/club-account";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LayoutDashboard, LogIn, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/bav-logo.png.asset.json";
import { NHAN_VAI_TRO, homePath, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "./NotificationBell";
import { PendingStudentAction } from "./PendingStudentAction";
import { saveStudentLoginIntent } from "@/lib/student-login-intent";

type Item = { to: string; label: string; exact?: boolean };

const CONG_KHAI: Item[] = [
  { to: "/", label: "Trang chủ", exact: true },
  { to: "/cau-lac-bo", label: "Câu lạc bộ" },
  { to: "/su-kien", label: "Sự kiện" },
];

const SINH_VIEN: Item[] = [
  ...CONG_KHAI,
  { to: "/lich-ca-nhan", label: "Lịch cá nhân" },
  { to: "/dang-theo-doi", label: "Đang theo dõi" },
];

/** Thanh điều hướng riêng của giao diện Sinh viên (link gốc "/"). */
export function StudentNav() {
  // Điện thoại: menu gọn vào nút ☰, bấm mới xổ xuống (không bị khuất khi hẹp ngang)
  const [moMenu, setMoMenu] = useState(false);
  const { vaiTro, nguoiDung, signOut, maNguoiDung, session } = useAuth();
  const navigate = useNavigate();
  const laSinhVien = vaiTro === "SinhVien";
  const laQuanLy = vaiTro === "DaiDienCLB" || vaiTro === "QuanTriVien";
  const items = laSinhVien ? SINH_VIEN : CONG_KHAI;
  const anhDaiDien = session?.user.user_metadata?.["avatar_url"] as string | undefined;
  const tenHienThi = nguoiDung?.HoTen || nguoiDung?.TenDangNhap || (laEmailNoiBo(nguoiDung?.EmailTruong) ? "" : nguoiDung?.EmailTruong) || "";
  const chuCai = tenHienThi
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <header className="glass-nav sticky top-0 z-40 border-b border-white/60 shadow-[0_6px_24px_-16px_rgb(31_35_95/0.45)]">
      <PendingStudentAction />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-6 lg:flex-nowrap">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
          <img src={logo.url} alt="Logo Học viện Ngân hàng" className="h-11 w-auto shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="text-lg font-extrabold tracking-tight text-primary">BAV CLUBS</div>
            <div className="hidden text-xs font-semibold text-muted-foreground sm:block">
              Học viện Ngân hàng
            </div>
          </div>
        </Link>

        <div className={cn("order-3 w-full lg:order-2 lg:block lg:w-auto lg:flex-1", moMenu ? "block" : "hidden")}>
          <nav className="flex flex-col gap-1 rounded-2xl border bg-card p-2 shadow-sm lg:flex-row lg:justify-center lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            {items.map((it) => (
              <Link
                key={it.to}
                to={it.to}
                activeOptions={{ exact: !!it.exact }}
                onClick={() => setMoMenu(false)}
                className="w-full shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold text-foreground/80 transition-colors hover:bg-secondary hover:text-primary lg:w-auto lg:rounded-full lg:py-2"
                activeProps={{
                  className:
                    "!bg-primary !text-primary-foreground shadow-[0_6px_18px_-8px_rgb(41_45_120/0.8)]",
                }}
              >
                {it.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3">
          {maNguoiDung ? (
            <>
              {laSinhVien && <NotificationBell />}
              {laQuanLy && (
                <Button asChild size="sm" variant="outline" className="font-bold">
                  <Link to={homePath(vaiTro)}>
                    <LayoutDashboard className="h-4 w-4" />
                    <span className="hidden sm:inline">Trang quản lý</span>
                  </Link>
                </Button>
              )}
              <Link
                to="/ho-so"
                title="Hồ sơ của tôi"
                className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 transition hover:bg-secondary sm:pr-3"
                activeProps={{ className: "bg-secondary" }}
              >
                {anhDaiDien ? (
                  <img
                    src={anhDaiDien}
                    alt="Hồ sơ của tôi"
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-full border object-cover"
                  />
                ) : (
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">
                    {chuCai || "?"}
                  </span>
                )}
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[150px] truncate text-sm font-bold">{tenHienThi}</span>
                  <span className="block text-xs font-semibold text-muted-foreground">
                    {vaiTro && NHAN_VAI_TRO[vaiTro]}
                  </span>
                </span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                className="bg-card/80"
                onClick={async () => {
                  await signOut();
                  navigate({ to: "/dang-nhap", replace: true });
                }}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </Button>
            </>
          ) : (
            <Button
              asChild
              size="sm"
              className="bg-accent font-bold text-accent-foreground hover:bg-accent/90"
            >
              <Link to="/dang-nhap" onClick={() => saveStudentLoginIntent()}>
                <LogIn className="h-4 w-4" /> Đăng nhập
              </Link>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="bg-card/80 lg:hidden"
            aria-label={moMenu ? "Đóng menu" : "Mở menu"}
            aria-expanded={moMenu}
            onClick={() => setMoMenu((v) => !v)}
          >
            {moMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
