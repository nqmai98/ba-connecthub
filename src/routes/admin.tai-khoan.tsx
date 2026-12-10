import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { GraduationCap, Lock, LockOpen, Search, ShieldCheck, SlidersHorizontal, Trash2, UsersRound, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { deleteUserAccount } from "@/lib/admin.functions";
import { laEmailNoiBo } from "@/lib/club-account";
import { NHAN_VAI_TRO, useAuth, type TenVaiTro } from "@/lib/auth";
import { formatDateTime, useCauLacBo } from "@/lib/data";
import { ConfirmDialog, Empty, GridSkeleton, RoleGate } from "@/components/common";
import { boDau } from "@/components/student/Filters";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { QuanLyCLB, type SearchQL } from "@/components/admin/QuanLyCLB";
import {
  AN_XL,
  BangQL,
  DanhTinh,
  MucLoc,
  NhomLoc,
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
    tt: z.enum(["hoat-dong", "khoa"]).optional(),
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
  const { loai = "tat-ca", q = "", tt, khoi, nhom, tk } = Route.useSearch();
  const navigate = useNavigate();
  const [moLoc, setMoLoc] = useState(false);
  const dat = (p: Partial<SearchQL>) =>
    navigate({ to: "/admin/tai-khoan", search: (s: SearchQL) => ({ ...s, ...p }), replace: true } as never);
  const dangLoc = !!(q || tt || khoi || nhom || tk);
  const xoaLoc = () => dat({ q: undefined, tt: undefined, khoi: undefined, nhom: undefined, tk: undefined });

  const khung: KhungLoc = ({ locThem, congCu, soLuong, donVi, demTT, noiDung }) => (
    <main className="mx-auto max-w-[1600px] px-3 py-6 sm:px-6 sm:py-8">
      <BannerTaiKhoan loai={loai} q={q} onTim={(v) => dat({ q: v || undefined })} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Bộ lọc dọc */}
        <aside className="h-fit rounded-2xl border bg-card shadow-[var(--shadow-soft)] lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <button
              type="button"
              onClick={() => setMoLoc((v) => !v)}
              className="flex items-center gap-2 font-extrabold text-primary lg:pointer-events-none"
              aria-expanded={moLoc}
            >
              <SlidersHorizontal className="h-4 w-4" /> Bộ lọc
              <span className="text-xs font-bold text-muted-foreground lg:hidden">{moLoc ? "(ẩn)" : "(hiện)"}</span>
            </button>
            {dangLoc && (
              <button type="button" onClick={xoaLoc} className="text-xs font-bold text-primary hover:underline">
                Xóa bộ lọc
              </button>
            )}
          </div>
          <div className={cn("space-y-4 p-4", !moLoc && "hidden lg:block")}>
            <NhomLoc tieuDe="Trạng thái tài khoản">
              <MucLoc active={!tt} count={demTT.tatCa} onClick={() => dat({ tt: undefined })}>
                Tất cả
              </MucLoc>
              <MucLoc active={tt === "hoat-dong"} count={demTT.hoatDong} onClick={() => dat({ tt: tt === "hoat-dong" ? undefined : "hoat-dong" })}>
                Đang hoạt động
              </MucLoc>
              <MucLoc active={tt === "khoa"} count={demTT.khoa} onClick={() => dat({ tt: tt === "khoa" ? undefined : "khoa" })}>
                Đã khóa
              </MucLoc>
            </NhomLoc>
            {locThem}
          </div>
        </aside>

        {/* Nội dung */}
        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-muted-foreground">
              {dangLoc ? "Tìm thấy " : "Có "}
              <span className="font-extrabold text-primary">{soLuong}</span> {donVi}
            </p>
            {congCu && <div className="flex flex-wrap gap-2">{congCu}</div>}
          </div>
          {noiDung}
        </section>
      </div>
    </main>
  );

  return loai === "clb" ? <QuanLyCLB khung={khung} /> : <Accounts loai={loai} khung={khung} />;
}

const O_TONG_QUAN: { loai: Loai; nhan: string; icon: LucideIcon }[] = [
  { loai: "tat-ca", nhan: "Tất cả", icon: UsersRound },
  { loai: "sinh-vien", nhan: "Sinh viên", icon: GraduationCap },
  { loai: "clb", nhan: "Câu lạc bộ", icon: UsersRound },
  { loai: "quan-tri", nhan: "Quản trị viên", icon: ShieldCheck },
];

/** Banner nền thiên hà: tiêu đề, ô tìm kiếm và 4 ô tổng quan dùng làm nút chọn mục. */
function BannerTaiKhoan({ loai, q, onTim }: { loai: Loai; q: string; onTim: (v: string) => void }) {
  const navigate = useNavigate();
  const { data: ds } = useDanhSachTaiKhoan();
  const { data: clubs } = useCauLacBo();
  const dem = (v: TenVaiTro) => (ds ?? []).filter((u) => u.vai_tro?.TenVaiTro === v).length;
  const coTK = new Set((ds ?? []).map((u) => u.MaCLB).filter((m) => m != null));
  const chuaCap = (clubs ?? []).filter((c) => !coTK.has(c.MaCLB)).length;
  const so: Record<Loai, number> = {
    "tat-ca": ds?.length ?? 0,
    "sinh-vien": dem("SinhVien"),
    clb: clubs?.length ?? 0,
    "quan-tri": dem("QuanTriVien"),
  };
  const phu: Partial<Record<Loai, string>> = { clb: `${chuaCap} CLB chưa cấp tài khoản` };
  // Đổi mục thì giữ từ khóa tìm kiếm, bỏ các bộ lọc riêng của mục cũ
  const chon = (l: Loai) =>
    navigate({
      to: "/admin/tai-khoan",
      search: (s: SearchQL) => ({ q: s.q, loai: l === "tat-ca" ? undefined : l }),
      replace: true,
    } as never);

  return (
    <section className="bg-galaxy overflow-hidden rounded-3xl text-white shadow-[0_18px_50px_-24px_rgb(31_35_95/0.7)]">
      <div className="galaxy-stars" aria-hidden />
      <div className="relative p-5 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accent">Quản trị BAV CLUBS</p>
            <h1 className="mt-1 text-2xl text-white sm:text-3xl">Quản lý tài khoản</h1>
          </div>
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-11 rounded-xl border-0 bg-white pl-10 text-foreground shadow-lg placeholder:text-muted-foreground"
              placeholder={loai === "clb" ? "Tìm theo tên CLB hoặc tên đăng nhập" : "Tìm theo tên, email hoặc tên đăng nhập"}
              value={q}
              onChange={(e) => onTim(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {O_TONG_QUAN.map(({ loai: l, nhan, icon: Icon }) => {
            const chon_ = loai === l;
            return (
              <button
                key={l}
                type="button"
                onClick={() => chon(l)}
                aria-pressed={chon_}
                className={cn(
                  "group flex items-center gap-3 rounded-2xl border p-3 text-left transition-all sm:p-4",
                  chon_
                    ? "border-white bg-white text-primary shadow-xl"
                    : "border-white/15 bg-white/[0.08] text-white backdrop-blur hover:-translate-y-0.5 hover:bg-white/[0.14]",
                )}
              >
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-xl sm:h-11 sm:w-11",
                    chon_ ? "bg-accent text-accent-foreground" : "bg-white/10 text-accent",
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-xs font-bold sm:text-sm", chon_ ? "text-primary/70" : "text-white/75")}>
                    {nhan}
                  </span>
                  <span className="block text-xl font-extrabold tabular-nums sm:text-2xl">{so[l]}</span>
                  {phu[l] && (
                    <span className={cn("block truncate text-[11px] font-semibold", chon_ ? "text-muted-foreground" : "text-white/60")}>
                      {phu[l]}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Mục Tất cả / Sinh viên / Quản trị viên: bảng tài khoản. */
function Accounts({ loai, khung }: { loai: Loai; khung: KhungLoc }) {
  const { q: tuKhoa = "", tt } = Route.useSearch();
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

  // Lọc theo mục + từ khóa trước (để đếm số theo trạng thái), rồi mới lọc trạng thái
  const truocTT = useMemo(() => {
    const k = boDau(tuKhoa.trim());
    return (q.data ?? [])
      .filter((u) => !vaiTroLoc || u.vai_tro?.TenVaiTro === vaiTroLoc)
      .filter(
        (u) =>
          !k ||
          boDau([u.HoTen, u.EmailTruong, u.TenDangNhap ?? "", u.cau_lac_bo?.TenCLB ?? ""].join(" ")).includes(k),
      );
  }, [q.data, tuKhoa, vaiTroLoc]);
  const soKhoa = truocTT.filter((u) => u.TrangThaiTaiKhoan === "BiKhoa").length;
  const rows = truocTT.filter((u) => !tt || (tt === "khoa") === (u.TrangThaiTaiKhoan === "BiKhoa"));

  /** Dòng phụ dưới tên: email (sinh viên, quản trị) hoặc tên đăng nhập · CLB phụ trách (đại diện CLB). */
  const dongPhu = (u: DongTaiKhoan) => {
    if (u.vai_tro?.TenVaiTro === "DaiDienCLB" || laEmailNoiBo(u.EmailTruong)) {
      const clb = u.cau_lac_bo?.TenCLB;
      // Tên hiển thị thường trùng tên CLB thì không lặp lại
      return [u.TenDangNhap, clb && clb !== u.HoTen ? clb : "Đại diện CLB"].filter(Boolean).join(" · ");
    }
    return u.EmailTruong;
  };

  const bang = q.isLoading ? (
    <GridSkeleton n={3} />
  ) : !rows.length ? (
    <Empty text="Không có tài khoản phù hợp" />
  ) : (
    <BangQL
      cot={[
        { nhan: "Tài khoản" },
        { nhan: "Vai trò", className: "w-44" },
        { nhan: "Ngày cấp", className: `w-48 ${AN_XL}` },
        { nhan: "Trạng thái", className: "w-36" },
        { nhan: "", className: "w-28" },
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
            <td className={`${O_BANG} ${AN_XL} whitespace-nowrap text-muted-foreground`}>
              {formatDateTime(u.NgayCapTaiKhoan)}
            </td>
            <td className={O_BANG}>
              <TrangThaiTK trangThai={u.TrangThaiTaiKhoan} />
            </td>
            <td className={O_BANG}>
              {!laToi && (
                <div className="flex justify-end gap-1.5">
                  <NutTT
                    nhan={khoa ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                    icon={khoa ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    onClick={() => khoaTK(u.MaNguoiDung, !khoa)}
                  />
                  {u.vai_tro?.TenVaiTro !== "QuanTriVien" && (
                    <NutTT
                      nguyHiem
                      nhan="Xóa tài khoản"
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => setXoa(u)}
                    />
                  )}
                </div>
              )}
            </td>
          </tr>
        );
      })}
    </BangQL>
  );

  return (
    <>
      {khung({
        soLuong: rows.length,
        donVi: "tài khoản",
        demTT: { tatCa: truocTT.length, hoatDong: truocTT.length - soKhoa, khoa: soKhoa },
        noiDung: bang,
      })}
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
