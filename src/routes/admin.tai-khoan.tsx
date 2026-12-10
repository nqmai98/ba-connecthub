import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { Lock, LockOpen, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { deleteUserAccount } from "@/lib/admin.functions";
import { laEmailNoiBo } from "@/lib/club-account";
import { NHAN_VAI_TRO, useAuth, type TenVaiTro } from "@/lib/auth";
import { formatDateTime, useCauLacBo } from "@/lib/data";
import { ConfirmDialog, Empty, GridSkeleton, Page, RoleGate } from "@/components/common";
import { FilterChip, ResultBar, boDau } from "@/components/student/Filters";
import { Input } from "@/components/ui/input";
import { QuanLyCLB, type SearchQL } from "@/components/admin/QuanLyCLB";
import {
  BangQL,
  DanhTinh,
  NutTT,
  O_BANG,
  TrangThaiTK,
  useDanhSachTaiKhoan,
  useKhoaTaiKhoan,
  type DongTaiKhoan,
  type KhungLoc,
} from "@/components/admin/BangQuanLy";

export const Route = createFileRoute("/admin/tai-khoan")({
  // loai: tat-ca | sinh-vien | clb | quan-tri; khoi, nhom, tk, capLai, email dùng cho mục Câu lạc bộ
  validateSearch: z.object({
    loai: z.enum(["tat-ca", "sinh-vien", "clb", "quan-tri"]).optional(),
    q: z.string().optional(),
    khoi: z.enum(["DoanThanhNien", "HoiSinhVien", "ChuaPhanLoai"]).optional(),
    nhom: z.coerce.number().int().optional(),
    tk: z.enum(["co", "chua"]).optional(),
    capLai: z.string().optional(),
    email: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Quản lý tài khoản – BAV CLUBS" },
      { name: "description", content: "Quản lý tài khoản sinh viên, câu lạc bộ và quản trị viên." },
      { property: "og:title", content: "Quản lý tài khoản – BAV CLUBS" },
      { property: "og:description", content: "Quản lý tài khoản sinh viên, câu lạc bộ và quản trị viên." },
    ],
  }),
  component: () => (
    <RoleGate vaiTro={["QuanTriVien"]}>
      <QuanLyTaiKhoan />
    </RoleGate>
  ),
});

type Loai = NonNullable<SearchQL["loai"]>;
const VAI_TRO_CUA_LOAI: Partial<Record<Loai, TenVaiTro>> = {
  "sinh-vien": "SinhVien",
  "quan-tri": "QuanTriVien",
};

function QuanLyTaiKhoan() {
  const { loai = "tat-ca", q = "" } = Route.useSearch();
  const navigate = useNavigate();

  const datTuKhoa = (v: string) =>
    navigate({ to: "/admin/tai-khoan", search: (s: SearchQL) => ({ ...s, q: v || undefined }), replace: true } as never);

  const khung: KhungLoc = ({ phai, them }) => <BoLocLoai loai={loai} phai={phai} them={them} />;

  return (
    <Page
      title="Quản lý tài khoản"
      actions={
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 rounded-xl pl-9"
            placeholder={loai === "clb" ? "Tìm theo tên CLB hoặc tên đăng nhập" : "Tìm theo tên, email hoặc tên đăng nhập"}
            value={q}
            onChange={(e) => datTuKhoa(e.target.value)}
          />
        </div>
      }
    >
      {loai === "clb" ? <QuanLyCLB khung={khung} /> : <Accounts loai={loai} khung={khung} />}
    </Page>
  );
}

/** Thẻ lọc: Tất cả · Sinh viên · Câu lạc bộ · Quản trị viên (giống nhau ở mọi mục). */
function BoLocLoai({ loai, phai, them }: { loai: Loai; phai?: ReactNode; them?: ReactNode }) {
  const navigate = useNavigate();
  const { data: ds } = useDanhSachTaiKhoan();
  const { data: clubs } = useCauLacBo();
  const dem = (v: TenVaiTro) => (ds ?? []).filter((u) => u.vai_tro?.TenVaiTro === v).length;
  // Đổi mục thì giữ từ khóa tìm kiếm, bỏ các bộ lọc riêng của mục cũ
  const chon = (l: Loai) =>
    navigate({
      to: "/admin/tai-khoan",
      search: (s: SearchQL) => ({ q: s.q, loai: l === "tat-ca" ? undefined : l }),
      replace: true,
    } as never);

  return (
    <div className="mb-5 space-y-3 rounded-2xl border bg-card p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <span className="w-28 shrink-0 text-sm font-bold text-muted-foreground">Phân loại</span>
          <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <FilterChip active={loai === "tat-ca"} count={ds?.length ?? 0} onClick={() => chon("tat-ca")}>
              Tất cả
            </FilterChip>
            <FilterChip active={loai === "sinh-vien"} count={dem("SinhVien")} onClick={() => chon("sinh-vien")}>
              Sinh viên
            </FilterChip>
            <FilterChip active={loai === "clb"} count={clubs?.length ?? 0} onClick={() => chon("clb")}>
              Câu lạc bộ
            </FilterChip>
            <FilterChip active={loai === "quan-tri"} count={dem("QuanTriVien")} onClick={() => chon("quan-tri")}>
              Quản trị viên
            </FilterChip>
          </div>
        </div>
        {phai && <div className="flex shrink-0 flex-wrap gap-2">{phai}</div>}
      </div>
      {them}
    </div>
  );
}

/** Mục Tất cả / Sinh viên / Quản trị viên: bảng tài khoản. */
function Accounts({ loai, khung }: { loai: Loai; khung: KhungLoc }) {
  const { q: tuKhoa = "" } = Route.useSearch();
  const navigate = useNavigate();
  const { maNguoiDung } = useAuth();
  const qc = useQueryClient();
  const khoaTK = useKhoaTaiKhoan();
  const [xoa, setXoa] = useState<DongTaiKhoan | null>(null);
  const xoaTaiKhoan = useServerFn(deleteUserAccount);
  const vaiTroLoc = VAI_TRO_CUA_LOAI[loai] ?? null;

  const vaiTroList = useQuery({
    queryKey: ["vai_tro"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("vai_tro").select("MaVaiTro, TenVaiTro, MoTaQuyen").order("MaVaiTro");
      if (error) throw error;
      return data;
    },
  });
  const q = useDanhSachTaiKhoan();

  const doiVaiTro = async (id: string, maVaiTro: number) => {
    const { error } = await supabase.from("nguoi_dung").update({ MaVaiTro: maVaiTro }).eq("MaNguoiDung", id);
    if (error) {
      toast.error("Đổi vai trò thất bại: " + error.message);
      return;
    }
    const ten = vaiTroList.data?.find((v) => v.MaVaiTro === maVaiTro)?.TenVaiTro as TenVaiTro | undefined;
    toast.success("Đã đổi vai trò thành " + (ten ? NHAN_VAI_TRO[ten] : "vai trò mới"));
    void qc.invalidateQueries({ queryKey: ["admin-accounts"] });
  };

  const tenCua = (u: DongTaiKhoan | null) =>
    u?.HoTen || u?.TenDangNhap || (laEmailNoiBo(u?.EmailTruong) ? "" : u?.EmailTruong) || "";

  const xacNhanXoa = async (u: DongTaiKhoan) => {
    try {
      await xoaTaiKhoan({ data: { maNguoiDung: u.MaNguoiDung } });
      toast.success("Đã xóa tài khoản " + tenCua(u));
      void qc.invalidateQueries({ queryKey: ["admin-accounts"] });
      void qc.invalidateQueries({ queryKey: ["dai-dien-clb"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const rows = useMemo(() => {
    const k = boDau(tuKhoa.trim());
    return (q.data ?? [])
      .filter((u) => !vaiTroLoc || u.vai_tro?.TenVaiTro === vaiTroLoc)
      .filter(
        (u) =>
          !k ||
          boDau([u.HoTen, u.EmailTruong, u.TenDangNhap ?? "", u.cau_lac_bo?.TenCLB ?? ""].join(" ")).includes(k),
      );
  }, [q.data, tuKhoa, vaiTroLoc]);

  /** Dòng phụ dưới tên: email (sinh viên, quản trị) hoặc tên đăng nhập · CLB phụ trách (đại diện CLB). */
  const dongPhu = (u: DongTaiKhoan) => {
    if (u.vai_tro?.TenVaiTro === "DaiDienCLB" || laEmailNoiBo(u.EmailTruong))
      return [u.TenDangNhap, u.cau_lac_bo?.TenCLB].filter(Boolean).join(" · ") || "—";
    return u.EmailTruong;
  };

  return (
    <>
      {khung({})}
      {q.isLoading ? (
        <GridSkeleton n={3} />
      ) : (
        <>
          <ResultBar
            count={rows.length}
            unit="tài khoản"
            filtering={!!tuKhoa}
            onClear={() =>
              navigate({ to: "/admin/tai-khoan", search: (s: SearchQL) => ({ ...s, q: undefined }), replace: true } as never)
            }
          />
          {!rows.length ? (
            <Empty text="Không có tài khoản phù hợp" />
          ) : (
            <BangQL
              cot={[
                { nhan: "Tài khoản" },
                { nhan: "Vai trò", className: "w-48" },
                { nhan: "Ngày cấp", className: "w-52" },
                { nhan: "Trạng thái", className: "w-40" },
                { nhan: "", className: "w-56" },
              ]}
            >
              {rows.map((u) => {
                const laToi = u.MaNguoiDung === maNguoiDung;
                const khoa = u.TrangThaiTaiKhoan === "BiKhoa";
                return (
                  <tr key={u.MaNguoiDung} className="transition-colors hover:bg-muted/40">
                    <td className={O_BANG}>
                      <DanhTinh
                        ten={tenCua(u) || "—"}
                        phu={dongPhu(u)}
                        nhan={
                          laToi && (
                            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-accent-foreground">
                              Bạn
                            </span>
                          )
                        }
                      />
                    </td>
                    <td className={O_BANG}>
                      <select
                        disabled={laToi}
                        aria-label={"Vai trò của " + tenCua(u)}
                        className="h-9 w-full rounded-lg border bg-background px-2 font-semibold disabled:opacity-60"
                        value={u.MaVaiTro}
                        onChange={(e) => doiVaiTro(u.MaNguoiDung, Number(e.target.value))}
                      >
                        {vaiTroList.data?.map((v) => (
                          <option key={v.MaVaiTro} value={v.MaVaiTro}>
                            {NHAN_VAI_TRO[v.TenVaiTro as TenVaiTro] ?? v.TenVaiTro}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={`${O_BANG} whitespace-nowrap text-muted-foreground`}>
                      {formatDateTime(u.NgayCapTaiKhoan)}
                    </td>
                    <td className={O_BANG}>
                      <TrangThaiTK trangThai={u.TrangThaiTaiKhoan} />
                    </td>
                    <td className={O_BANG}>
                      {!laToi && (
                        <div className="flex justify-end gap-2">
                          <NutTT
                            icon={khoa ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                            onClick={() => khoaTK(u.MaNguoiDung, !khoa)}
                          >
                            {khoa ? "Mở khóa" : "Khóa"}
                          </NutTT>
                          {u.vai_tro?.TenVaiTro !== "QuanTriVien" && (
                            <NutTT
                              nguyHiem
                              nhan={"Xóa tài khoản " + tenCua(u)}
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              onClick={() => setXoa(u)}
                            >
                              Xóa
                            </NutTT>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </BangQL>
          )}
        </>
      )}
      <ConfirmDialog
        open={!!xoa}
        onOpenChange={(o) => !o && setXoa(null)}
        title={`Xóa tài khoản ${tenCua(xoa)}?`}
        description={
          xoa?.vai_tro?.TenVaiTro === "DaiDienCLB"
            ? `Tài khoản đại diện sẽ bị xóa vĩnh viễn; CLB ${xoa?.cau_lac_bo?.TenCLB ?? ""} vẫn được giữ lại.`
            : "Tài khoản và dữ liệu cá nhân trên BAV CLUBS sẽ bị xóa vĩnh viễn."
        }
        confirmText="Xóa vĩnh viễn"
        destructive
        onConfirm={() => xoa && xacNhanXoa(xoa)}
      />
    </>
  );
}
