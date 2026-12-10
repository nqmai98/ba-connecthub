import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Các phần giao diện dùng chung cho mọi mục của trang Quản lý tài khoản
 * (Tất cả · Sinh viên · Câu lạc bộ · Quản trị viên) để các mục trình bày giống nhau.
 */

export type DongTaiKhoan = {
  MaNguoiDung: string;
  HoTen: string;
  EmailTruong: string;
  TenDangNhap: string | null;
  SoDienThoai: string | null;
  MaVaiTro: number;
  MaCLB: number | null;
  TrangThaiTaiKhoan: string;
  NgayCapTaiKhoan: string;
  vai_tro: { TenVaiTro: string } | null;
  cau_lac_bo: { TenCLB: string; EmailLienHe: string | null } | null;
};

/** Toàn bộ tài khoản (dùng cho bảng, số đếm bộ lọc và trạng thái tài khoản CLB). */
export function useDanhSachTaiKhoan() {
  return useQuery({
    queryKey: ["admin-accounts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nguoi_dung")
        // cau_lac_bo phải chỉ rõ khoá ngoại: giữa nguoi_dung và cau_lac_bo còn một
        // đường quan hệ nhiều-nhiều qua theo_doi_clb nên PostgREST không tự chọn được
        .select("*, vai_tro(TenVaiTro), cau_lac_bo!nguoi_dung_MaCLB_fkey(TenCLB, EmailLienHe)")
        .order("NgayCapTaiKhoan", { ascending: false });
      if (error) throw error;
      return data as unknown as DongTaiKhoan[];
    },
  });
}

/** Khóa / mở khóa một tài khoản. */
export function useKhoaTaiKhoan() {
  const qc = useQueryClient();
  return async (maNguoiDung: string, khoa: boolean) => {
    const { error } = await supabase
      .from("nguoi_dung")
      .update({ TrangThaiTaiKhoan: khoa ? "BiKhoa" : "HoatDong" })
      .eq("MaNguoiDung", maNguoiDung);
    if (error) {
      toast.error("Thao tác thất bại: " + error.message);
      return;
    }
    toast.success(khoa ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản");
    void qc.invalidateQueries({ queryKey: ["admin-accounts"] });
  };
}

/**
 * Khung trang chung của mọi mục: banner + cột bộ lọc dọc bên trái + nội dung bên phải.
 *  - locThem: các nhóm lọc riêng của mục (thêm vào cột bộ lọc)
 *  - congCu: nút riêng của mục, đặt cạnh dòng kết quả
 *  - soLuong / donVi: dòng "Có N ..."
 */
export type KhungLoc = (opts: {
  locThem?: ReactNode;
  congCu?: ReactNode;
  soLuong: number;
  donVi: string;
  /** Số lượng cho nhóm lọc "Trạng thái tài khoản" (đã áp các bộ lọc khác) */
  demTT: { tatCa: number; hoatDong: number; khoa: number };
  noiDung: ReactNode;
}) => ReactNode;

/** Ẩn cột ở màn hình nhỏ hơn 1280px để bảng không phải cuộn ngang. */
export const AN_XL = "hidden xl:table-cell";

/** Một nhóm trong cột bộ lọc dọc. */
export function NhomLoc({ tieuDe, children }: { tieuDe: string; children: ReactNode }) {
  return (
    <div className="border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">{tieuDe}</h3>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

/** Một lựa chọn trong nhóm lọc: nút tròn + nhãn + số lượng. */
export function MucLoc({
  active,
  count,
  onClick,
  children,
  thut,
}: {
  active: boolean;
  count?: number | undefined;
  onClick: () => void;
  children: ReactNode;
  thut?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors",
        active ? "bg-primary/[0.07] text-primary" : "text-foreground/80 hover:bg-muted",
        thut && "pl-7 text-[13px]",
      )}
    >
      <span
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 transition-colors",
          active ? "border-primary" : "border-muted-foreground/40",
        )}
      >
        {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count !== undefined && (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums",
            active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

/** Khung bảng: viền bo tròn, tiêu đề cột nhỏ in hoa, các dòng ngăn bằng đường mảnh. */
export function BangQL({ cot, children }: { cot: { nhan: string; className?: string }[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card shadow-[var(--shadow-soft)]">
      {/* Điện thoại: mỗi dòng thành một thẻ (tên ở trên, trạng thái + nút ở dưới), không phải cuộn ngang */}
      <table
        className={cn(
          "w-full text-sm md:min-w-[720px] md:table-fixed",
          "max-md:block max-md:[&>tbody]:block",
          "max-md:[&>tbody>tr]:grid max-md:[&>tbody>tr]:grid-cols-[minmax(0,1fr)_auto] max-md:[&>tbody>tr]:items-center",
          "max-md:[&>tbody>tr]:gap-x-3 max-md:[&>tbody>tr]:gap-y-2.5 max-md:[&>tbody>tr]:p-4",
          "max-md:[&>tbody>tr>td:nth-child(-n+2)]:col-span-2",
          "max-md:[&>tbody>tr>td:nth-child(2)]:pl-[52px]",
        )}
      >
        <thead className="border-b bg-muted/60 max-md:hidden text-left text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
          <tr>
            {cot.map((c, i) => (
              <th key={i} className={cn("px-4 py-3", c.className)}>
                {c.nhan}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

/** Lớp chung của một ô trong bảng. */
export const O_BANG = "px-4 py-3 align-middle max-md:p-0";

/** Ô "danh tính": ảnh/chữ viết tắt + tên đậm + dòng phụ. */
export function DanhTinh({
  anh,
  ten,
  phu,
  nhan,
}: {
  anh?: ReactNode;
  ten: string;
  phu?: ReactNode;
  nhan?: ReactNode;
}) {
  const chuCai =
    ten
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";
  return (
    <div className="flex min-w-0 items-center gap-3">
      {anh ?? (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
          {chuCai}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-bold text-foreground">{ten}</span>
          {nhan}
        </div>
        {phu && <div className="mt-0.5 truncate text-xs font-medium text-muted-foreground">{phu}</div>}
      </div>
    </div>
  );
}

/** Nhãn trạng thái tài khoản. */
export function TrangThaiTK({ trangThai }: { trangThai: string | null }) {
  const [nhan, lop] =
    trangThai === "BiKhoa"
      ? ["Đã khóa", "bg-destructive/10 text-destructive"]
      : trangThai
        ? ["Hoạt động", "bg-success/15 text-success"]
        : ["Chưa cấp", "bg-muted text-muted-foreground"];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold", lop)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {nhan}
    </span>
  );
}

/** Nút thao tác trong bảng (cùng cỡ ở mọi mục). Không có chữ thì hiện chú thích khi rê chuột. */
export function NutTT({
  icon,
  children,
  onClick,
  nguyHiem,
  nhan,
}: {
  icon: ReactNode;
  children?: ReactNode;
  onClick: () => void;
  nguyHiem?: boolean;
  nhan: string;
}) {
  const nut = (
    <Button
      size="sm"
      variant="outline"
      aria-label={nhan}
      onClick={onClick}
      className={cn(
        "h-8 gap-1.5 rounded-lg text-xs font-bold",
        children ? "px-2.5" : "w-8 px-0",
        nguyHiem
          ? "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          : "hover:border-primary hover:bg-primary/5 hover:text-primary",
      )}
    >
      {icon}
      {children}
    </Button>
  );
  if (children) return nut;
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>{nut}</TooltipTrigger>
        <TooltipContent>{nhan}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
