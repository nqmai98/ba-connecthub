import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Copy,
  Dices,
  DownloadCloud,
  KeyRound,
  ListTree,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Save,
  Trash2,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dbMoi } from "@/lib/db-moi";
import {
  formatDateTime,
  NHAN_KHOI,
  NHAN_TRANG_THAI_HOAT_DONG,
  useCauLacBo,
  type CauLacBo,
  type KhoiToChuc,
  type NhomToChuc,
} from "@/lib/data";
import { khoiCuaCLB, maNhomCuaCLB, useSoDoToChuc } from "@/lib/so-do-to-chuc";
import { createClubAccount, deleteClub } from "@/lib/admin.functions";
import { CapLaiMatKhauDialog, type MoCapLai } from "@/components/admin/CapLaiMatKhau";
import { USERNAME_HINT, USERNAME_REGEX } from "@/lib/club-account";
import { Card, ClubLogo, Empty, GridSkeleton } from "@/components/common";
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
import { ClubForm, clbSangDraft } from "@/components/forms";
import { FilterChip, FilterGroup, ResultBar, boDau } from "@/components/student/Filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Tham số trên đường dẫn của trang Quản lý tài khoản dùng cho phần Câu lạc bộ. */
export type SearchQL = {
  loai?: "tat-ca" | "sinh-vien" | "clb" | "quan-tri" | undefined;
  tk?: "co" | "chua" | undefined;
  q?: string | undefined;
  khoi?: "DoanThanhNien" | "HoiSinhVien" | "ChuaPhanLoai" | undefined;
  nhom?: number | undefined;
  capLai?: string | undefined;
  email?: string | undefined;
};

const routeTaiKhoan = getRouteApi("/admin/tai-khoan");

type CLBKemNhom = CauLacBo & { MaNhom: number | null; Khoi: KhoiToChuc | null };

/**
 * Quản lý CLB (PTTKHT Hình 14):
 *  - Một nút duy nhất "Thêm tài khoản CLB": tạo tài khoản đại diện (kèm hồ sơ CLB mới nếu CLB chưa có).
 *    Thông tin chi tiết của CLB do đại diện tự cập nhật; Quản trị viên sửa được bất kỳ lúc nào.
 *  - Phân nhóm theo sơ đồ tổ chức Đoàn Thanh niên – Hội Sinh viên giống giao diện Sinh viên.
 *  - Quản lý danh mục đơn vị trong sơ đồ tổ chức (bảng don_vi_to_chuc) – chức năng "quản lý danh mục".
 */
export function QuanLyCLB({ khung }: { khung: KhungLoc }) {
  const { q = "", khoi, nhom, tk, capLai, email: emailYeuCau } = routeTaiKhoan.useSearch() as SearchQL;
  const { data: dsTaiKhoan } = useDanhSachTaiKhoan();
  const khoaTK = useKhoaTaiKhoan();
  // Tài khoản đại diện của từng CLB (để hiện ngày cấp, trạng thái và khóa / mở khóa)
  const tkTheoCLB = useMemo(() => {
    const m = new Map<number, DongTaiKhoan>();
    for (const u of dsTaiKhoan ?? []) if (u.MaCLB != null) m.set(u.MaCLB, u);
    return m;
  }, [dsTaiKhoan]);
  const navigate = useNavigate();
  const { data: clubs, isLoading } = useCauLacBo();
  const { data: dsNhom, chuaNhap, chuaCoCauTruc } = useSoDoToChuc();
  const qc = useQueryClient();
  const [dangNhap, setDangNhap] = useState(false);

  /** Chạy hàm CSDL khoi_tao_so_do_to_chuc: thêm 9 đơn vị, xếp CLB cũ, thêm CLB còn thiếu trong sơ đồ. */
  const nhapSoDo = async () => {
    setDangNhap(true);
    const { data, error } = await dbMoi.rpc("khoi_tao_so_do_to_chuc");
    setDangNhap(false);
    if (error) {
      toast.error("Chưa nhập được sơ đồ tổ chức. Kiểm tra CSDL đã có cấu trúc mới rồi thử lại.");
      return;
    }
    const kq = data as { DonViMoi: number; CLBDuocXep: number; CLBMoi: number };
    toast.success(
      `Đã nhập sơ đồ: ${kq.DonViMoi} đơn vị mới · xếp ${kq.CLBDuocXep} CLB đang có · thêm ${kq.CLBMoi} CLB`,
    );
    qc.invalidateQueries({ queryKey: ["don_vi_to_chuc"] });
    qc.invalidateQueries({ queryKey: ["cau_lac_bo"] });
  };

  // Quan hệ 1–1: mỗi CLB có tối đa một tài khoản đại diện (nguoi_dung.MaCLB UNIQUE)
  const reps = useQuery({
    queryKey: ["dai-dien-clb"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nguoi_dung")
        .select("MaNguoiDung, MaCLB, TenDangNhap, EmailTruong")
        .not("MaCLB", "is", null);
      if (error) throw error;
      const map: Record<number, string> = {};
      for (const r of data ?? [])
        if (r.MaCLB !== null) map[r.MaCLB] = r.TenDangNhap ?? r.EmailTruong;
      return map;
    },
  });

  const [themTK, setThemTK] = useState<{ maCLB?: number } | null>(null);
  const [edit, setEdit] = useState<CauLacBo | null>(null);
  const [toDelete, setToDelete] = useState<CauLacBo | null>(null);
  const [danhMuc, setDanhMuc] = useState(false);
  const [fresh, setFresh] = useState<number | null>(null);
  const [capLaiMK, setCapLaiMK] = useState<MoCapLai | null>(null);

  // Bấm thông báo "Yêu cầu cấp lại mật khẩu" -> tự mở hộp thoại cấp lại cho đúng CLB
  useEffect(() => {
    if (!capLai) return;
    setCapLaiMK({ username: capLai, email: emailYeuCau ?? "" });
    navigate({
      to: "/admin/tai-khoan",
      search: (s: SearchQL) => ({ ...s, loai: "clb", capLai: undefined, email: undefined }),
      replace: true,
    } as never);
  }, [capLai]);

  const tatCa: CLBKemNhom[] = useMemo(
    () => (clubs ?? []).map((c) => ({ ...c, MaNhom: maNhomCuaCLB(c, dsNhom), Khoi: khoiCuaCLB(c, dsNhom) })),
    [clubs, dsNhom],
  );
  const khoiCua = (c: CLBKemNhom) => c.Khoi;

  const theoTuKhoa = useMemo(() => {
    const k = boDau(q.trim());
    return k
      ? tatCa.filter((c) => boDau(`${c.TenCLB} ${reps.data?.[c.MaCLB] ?? ""}`).includes(k))
      : tatCa;
  }, [tatCa, q, reps.data]);
  const theoKhoi = theoTuKhoa.filter((c) =>
    !khoi ? true : khoi === "ChuaPhanLoai" ? c.Khoi == null : khoiCua(c) === khoi,
  );
  const theoNhom = theoKhoi.filter((c) => !nhom || c.MaNhom === nhom);
  const coTK = (c: CLBKemNhom) => !!reps.data?.[c.MaCLB];
  const chuaCoTK = theoNhom.filter((c) => !coTK(c)).length;

  // Sắp theo thứ tự trong sơ đồ tổ chức (Đoàn trước, Hội sau), rồi theo tên
  const thuTuNhom = useMemo(() => {
    const m = new Map<number, number>();
    [...dsNhom]
      .sort((a, b) => (a.Khoi === b.Khoi ? a.ThuTu - b.ThuTu : a.Khoi === "DoanThanhNien" ? -1 : 1))
      .forEach((n, i) => m.set(n.MaNhom, i));
    return m;
  }, [dsNhom]);
  const list = useMemo(
    () =>
      theoNhom
        .filter((c) => (tk === "co" ? coTK(c) : tk === "chua" ? !coTK(c) : true))
        .sort(
          (a, b) =>
            (thuTuNhom.get(a.MaNhom ?? -1) ?? 999) - (thuTuNhom.get(b.MaNhom ?? -1) ?? 999) ||
            a.TenCLB.localeCompare(b.TenCLB, "vi"),
        ),
    [theoNhom, tk, thuTuNhom, reps.data],
  );

  const dat = (p: Partial<SearchQL>) =>
    navigate({ to: "/admin/tai-khoan", search: (s: SearchQL) => ({ ...s, loai: "clb", ...p }), replace: true } as never);

  const nhomCuaKhoi = khoi && khoi !== "ChuaPhanLoai" ? dsNhom.filter((n: NhomToChuc) => n.Khoi === khoi) : [];

  return (
    <>
      {khung({
        phai: (
          <>
            <Button variant="outline" className="h-10 rounded-xl font-bold" onClick={() => setDanhMuc(true)}>
              <ListTree className="h-4 w-4" /> Sơ đồ tổ chức
            </Button>
            <Button
              onClick={() => setThemTK({})}
              className="h-10 rounded-xl bg-accent font-bold text-accent-foreground hover:bg-accent/90"
            >
              <UserPlus className="h-4 w-4" /> Thêm tài khoản CLB
            </Button>
          </>
        ),
        them: (
          <>
            <FilterGroup label="Tổ chức">
              <FilterChip active={!khoi} count={theoTuKhoa.length} onClick={() => dat({ khoi: undefined, nhom: undefined })}>
                Tất cả
              </FilterChip>
              {(Object.keys(NHAN_KHOI) as KhoiToChuc[]).map((k) => (
                <FilterChip
                  key={k}
                  active={khoi === k}
                  count={theoTuKhoa.filter((c) => khoiCua(c) === k).length}
                  onClick={() => dat({ khoi: khoi === k ? undefined : k, nhom: undefined })}
                >
                  {NHAN_KHOI[k]}
                </FilterChip>
              ))}
              <FilterChip
                active={khoi === "ChuaPhanLoai"}
                count={theoTuKhoa.filter((c) => c.Khoi == null).length}
                onClick={() => dat({ khoi: khoi === "ChuaPhanLoai" ? undefined : "ChuaPhanLoai", nhom: undefined })}
              >
                Khác / chưa chọn
              </FilterChip>
              {nhomCuaKhoi.length > 0 && (
                <select
                  aria-label="Lọc theo đơn vị"
                  value={nhom ?? ""}
                  onChange={(e) => dat({ nhom: e.target.value ? Number(e.target.value) : undefined })}
                  className="h-9 shrink-0 rounded-full border bg-background px-3 text-sm font-bold text-primary"
                >
                  <option value="">Mọi đơn vị ({theoKhoi.length})</option>
                  {nhomCuaKhoi.map((n) => (
                    <option key={n.MaNhom} value={n.MaNhom}>
                      {n.TenNhom} ({theoKhoi.filter((c) => c.MaNhom === n.MaNhom).length})
                    </option>
                  ))}
                </select>
              )}
            </FilterGroup>
            <FilterGroup label="Tài khoản">
              <FilterChip active={!tk} count={theoNhom.length} onClick={() => dat({ tk: undefined })}>
                Tất cả
              </FilterChip>
              <FilterChip active={tk === "co"} count={theoNhom.length - chuaCoTK} onClick={() => dat({ tk: tk === "co" ? undefined : "co" })}>
                Đã cấp
              </FilterChip>
              <FilterChip active={tk === "chua"} count={chuaCoTK} onClick={() => dat({ tk: tk === "chua" ? undefined : "chua" })}>
                Chưa cấp
              </FilterChip>
            </FilterGroup>
          </>
        ),
      })}

      {(chuaNhap || chuaCoCauTruc) && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-accent bg-accent/10 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="font-extrabold text-primary">
              {chuaCoCauTruc ? "CSDL chưa có cấu trúc sơ đồ tổ chức" : "Chưa nhập sơ đồ tổ chức Đoàn – Hội"}
            </p>
          </div>
          {chuaNhap && (
            <Button
              onClick={nhapSoDo}
              disabled={dangNhap}
              className="shrink-0 rounded-xl bg-accent font-bold text-accent-foreground hover:bg-accent/90"
            >
              <DownloadCloud className="h-4 w-4" />
              {dangNhap ? "Đang nhập…" : "Nhập sơ đồ tổ chức"}
            </Button>
          )}
        </div>
      )}

      {isLoading ? (
        <GridSkeleton n={3} />
      ) : !tatCa.length ? (
        <Empty text="Chưa có câu lạc bộ. Bấm “Thêm tài khoản CLB” để tạo CLB đầu tiên." />
      ) : (
        <>
          <ResultBar
            count={list.length}
            unit="câu lạc bộ"
            filtering={!!q || !!khoi || !!nhom || !!tk}
            onClear={() => navigate({ to: "/admin/tai-khoan", search: { loai: "clb" }, replace: true } as never)}
          />
          {!list.length ? (
            <Empty text="Không tìm thấy câu lạc bộ phù hợp" />
          ) : (
            <BangQL
              cot={[
                { nhan: "Câu lạc bộ" },
                { nhan: "Tài khoản đại diện", className: "w-56" },
                { nhan: "Ngày cấp", className: "w-52" },
                { nhan: "Trạng thái", className: "w-40" },
                { nhan: "", className: "w-[19rem]" },
              ]}
            >
              {list.map((c) => {
                const u = tkTheoCLB.get(c.MaCLB);
                const tenDN = reps.data?.[c.MaCLB];
                const khoa = u?.TrangThaiTaiKhoan === "BiKhoa";
                return (
                  <tr
                    key={c.MaCLB}
                    id={"club-" + c.MaCLB}
                    className={cn("transition-colors hover:bg-muted/40", c.MaCLB === fresh && "bg-accent/10")}
                  >
                    <td className={O_BANG}>
                      <DanhTinh
                        anh={<ClubLogo club={c} size={40} />}
                        ten={c.TenCLB}
                        phu={[
                          c.don_vi_to_chuc?.TenDonVi ?? "Khác",
                          c.Khoi ? NHAN_KHOI[c.Khoi] : null,
                          NHAN_TRANG_THAI_HOAT_DONG[c.TrangThaiHoatDong],
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        nhan={
                          c.MaCLB === fresh && (
                            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-accent-foreground">
                              Vừa tạo
                            </span>
                          )
                        }
                      />
                    </td>
                    <td className={O_BANG}>
                      {tenDN ? (
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-bold">
                            <KeyRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">{tenDN}</span>
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                            {c.EmailLienHe || "Chưa có email liên hệ"}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className={`${O_BANG} whitespace-nowrap text-muted-foreground`}>
                      {u ? formatDateTime(u.NgayCapTaiKhoan) : "—"}
                    </td>
                    <td className={O_BANG}>
                      <TrangThaiTK trangThai={tenDN ? (u?.TrangThaiTaiKhoan ?? "HoatDong") : null} />
                    </td>
                    <td className={O_BANG}>
                      <div className="flex justify-end gap-2">
                        {tenDN ? (
                          <>
                            <NutTT
                              nhan="Cấp lại mật khẩu"
                              icon={<KeyRound className="h-3.5 w-3.5" />}
                              onClick={() => setCapLaiMK({ username: tenDN, email: c.EmailLienHe ?? "" })}
                            >
                              Cấp lại MK
                            </NutTT>
                            {u && (
                              <NutTT
                                nhan={khoa ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                                icon={khoa ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                                onClick={() => khoaTK(u.MaNguoiDung, !khoa)}
                              >
                                {khoa ? "Mở khóa" : "Khóa"}
                              </NutTT>
                            )}
                          </>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setThemTK({ maCLB: c.MaCLB })}
                            className="h-8 gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-bold text-accent-foreground hover:bg-accent/90"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Cấp tài khoản
                          </Button>
                        )}
                        <NutTT nhan={"Sửa " + c.TenCLB} icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEdit(c)} />
                        <NutTT
                          nguyHiem
                          nhan={"Xóa " + c.TenCLB}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => setToDelete(c)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </BangQL>
          )}
        </>
      )}

      {/* Sửa thông tin CLB – form điền sẵn dữ liệu hiện có, Quản trị viên chỉ sửa phần cần sửa */}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Sửa thông tin – {edit?.TenCLB}</DialogTitle>
          </DialogHeader>
          {edit && (
            <Card className="border-0 p-0 shadow-none">
              <ClubForm
                key={edit.MaCLB}
                initial={clbSangDraft(edit)}
                cheDo="admin"
                onSaved={() => {
                  setEdit(null);
                  qc.invalidateQueries({ queryKey: ["cau_lac_bo"] });
                }}
              />
            </Card>
          )}
        </DialogContent>
      </Dialog>

      <ThemTaiKhoanDialog
        mo={themTK}
        clubs={tatCa}
        taiKhoan={reps.data ?? {}}
        onClose={() => setThemTK(null)}
        onCreated={(id) => {
          setFresh(id);
          void qc.invalidateQueries({ queryKey: ["admin-accounts"] });
          setTimeout(() => document.getElementById("club-" + id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
        }}
      />
      <DeleteDialog
        club={toDelete}
        account={toDelete ? reps.data?.[toDelete.MaCLB] : undefined}
        onClose={() => setToDelete(null)}
        onDeleted={(id) => {
          setFresh((f) => (f === id ? null : f));
          void qc.invalidateQueries({ queryKey: ["admin-accounts"] });
        }}
      />
      <CapLaiMatKhauDialog mo={capLaiMK} onClose={() => setCapLaiMK(null)} />
      <DanhMucDonViDialog open={danhMuc} onClose={() => setDanhMuc(false)} clubs={tatCa} />
    </>
  );
}

const randomPassword = () => {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const buf = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(buf, (n) => chars[n % chars.length]).join("");
};

/**
 * "Thêm tài khoản CLB" – chức năng duy nhất để đưa CLB vào hệ thống:
 *  - CLB mới: nhập tên CLB -> hệ thống tạo hồ sơ CLB rỗng + tài khoản đại diện.
 *  - CLB đã có (chưa có tài khoản): chọn CLB -> chỉ tạo tài khoản đại diện.
 * Giới thiệu, logo, ảnh bìa... do đại diện CLB tự điền sau khi đăng nhập.
 */
function ThemTaiKhoanDialog({
  mo,
  clubs,
  taiKhoan,
  onClose,
  onCreated,
}: {
  mo: { maCLB?: number } | null;
  clubs: CauLacBo[];
  taiKhoan: Record<number, string>;
  onClose: () => void;
  onCreated: (maCLB: number) => void;
}) {
  const create = useServerFn(createClubAccount);
  const qc = useQueryClient();
  // "co-san" chỉ dùng khi bấm "Chưa có tài khoản – cấp ngay" ở một dòng CLB cụ thể
  const [cheDo, setCheDo] = useState<"moi" | "co-san">("moi");
  const [maCLB, setMaCLB] = useState<number | null>(null);
  const [form, setForm] = useState({ clubName: "", username: "", password: "", emailLienHe: "" });
  const [done, setDone] = useState<{ clubName: string; username: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mo) return;
    setCheDo(mo.maCLB ? "co-san" : "moi");
    setMaCLB(mo.maCLB ?? null);
    setForm({ clubName: "", username: "", password: randomPassword(), emailLienHe: "" });
    setDone(null);
  }, [mo]);

  const clbChon = clubs.find((c) => c.MaCLB === maCLB);

  const submit = async () => {
    const username = form.username.trim().toLowerCase();
    const clubName = cheDo === "moi" ? form.clubName.trim() : (clbChon?.TenCLB ?? "");
    if (cheDo === "co-san" && !clbChon) {
      toast.error("Vui lòng chọn CLB cần cấp tài khoản");
      return;
    }
    if (clubName.length < 2) {
      toast.error("Vui lòng nhập tên đầy đủ CLB");
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      toast.error("Tên đăng nhập không hợp lệ: " + USERNAME_HINT);
      return;
    }
    if (form.password.length < 8) {
      toast.error("Mật khẩu tối thiểu 8 ký tự");
      return;
    }
    const emailLienHe = form.emailLienHe.trim().toLowerCase();
    if (emailLienHe && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLienHe)) {
      toast.error("Email liên hệ không hợp lệ");
      return;
    }
    setBusy(true);
    try {
      const res = await create({
        data: {
          ...(cheDo === "co-san" && clbChon ? { maCLB: clbChon.MaCLB } : {}),
          clubName,
          username,
          password: form.password,
          ...(emailLienHe ? { emailLienHe } : {}),
        },
      });
      toast.success("Đã tạo tài khoản cho " + clubName);
      await Promise.all([
        qc.refetchQueries({ queryKey: ["cau_lac_bo"] }),
        qc.refetchQueries({ queryKey: ["dai-dien-clb"] }),
        qc.invalidateQueries({ queryKey: ["admin-accounts"] }),
      ]);
      onCreated(res.maCLB);
      setDone({ clubName, username, password: form.password });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!done) return;
    try {
      await navigator.clipboard.writeText(
        `CLB: ${done.clubName}\nTên đăng nhập: ${done.username}\nMật khẩu: ${done.password}\nĐăng nhập tại: ${window.location.origin}/clb/dang-nhap`,
      );
      toast.success("Đã sao chép thông tin đăng nhập");
    } catch {
      toast.error("Không thể sao chép, hãy chép thủ công");
    }
  };

  return (
    <Dialog open={!!mo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {done ? "Tạo tài khoản thành công" : cheDo === "co-san" ? "Cấp tài khoản cho CLB" : "Thêm tài khoản CLB"}
          </DialogTitle>
        </DialogHeader>
        {done ? (
          <div className="space-y-3">
            <div className="space-y-1 rounded-xl border bg-muted p-4 text-sm">
              <div>
                <span className="font-semibold text-muted-foreground">CLB: </span>
                <b>{done.clubName}</b>
              </div>
              <div>
                <span className="font-semibold text-muted-foreground">Tên đăng nhập: </span>
                <b>{done.username}</b>
              </div>
              <div>
                <span className="font-semibold text-muted-foreground">Mật khẩu: </span>
                <b>{done.password}</b>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={copy}>
                <Copy className="h-4 w-4" /> Sao chép
              </Button>
              <Button onClick={onClose} className="bg-primary font-bold">
                Xong
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {cheDo === "moi" ? (
                <div className="space-y-1.5">
                  <Label>Tên đầy đủ CLB *</Label>
                  <Input
                    value={form.clubName}
                    maxLength={255}
                    onChange={(e) => setForm({ ...form, clubName: e.target.value })}
                    placeholder="VD: SEC - CLB Chứng khoán"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Câu lạc bộ</Label>
                  <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-bold">
                    {clbChon?.TenCLB}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Tên đăng nhập *</Label>
                <Input
                  value={form.username}
                  maxLength={30}
                  autoCapitalize="none"
                  autoComplete="off"
                  onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
                  placeholder="VD: sec.hvnh"
                />
                <p className="text-xs font-medium text-muted-foreground">{USERNAME_HINT}</p>
              </div>
              <div className="space-y-1.5">
                <Label>Email liên hệ của CLB</Label>
                <Input
                  type="email"
                  value={form.emailLienHe}
                  maxLength={255}
                  autoComplete="off"
                  onChange={(e) => setForm({ ...form, emailLienHe: e.target.value })}
                  placeholder="VD: clb@hvnh.edu.vn"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mật khẩu * (tối thiểu 8 ký tự)</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={form.password}
                    maxLength={72}
                    autoComplete="off"
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setForm({ ...form, password: randomPassword() })}
                  >
                    <Dices className="h-4 w-4" /> Ngẫu nhiên
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Hủy
              </Button>
              <Button disabled={busy} onClick={submit} className="bg-primary font-bold">
                {busy ? "Đang tạo..." : "Tạo tài khoản"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Quản lý danh mục đơn vị trong sơ đồ tổ chức Đoàn Thanh niên – Hội Sinh viên (bảng don_vi_to_chuc).
 * Mặc định có 9 đơn vị theo sơ đồ; đổi tên đơn vị thì nhãn "Đơn vị trực thuộc" của các CLB tự cập nhật.
 * Xóa đơn vị đang có CLB: các CLB đó chuyển về "Khác" (CSDL: on delete set null) – nên chặn trên giao diện.
 */
function DanhMucDonViDialog({
  open,
  onClose,
  clubs,
}: {
  open: boolean;
  onClose: () => void;
  clubs: CauLacBo[];
}) {
  const { data: dsDonVi } = useSoDoToChuc();
  const qc = useQueryClient();
  const [moi, setMoi] = useState<{ khoi: KhoiToChuc; ten: string }>({ khoi: "HoiSinhVien", ten: "" });
  const [sua, setSua] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const dem = (ma: number) => clubs.filter((c) => c.MaDonVi === ma).length;
  const lamMoi = () => {
    qc.invalidateQueries({ queryKey: ["don_vi_to_chuc"] });
    qc.invalidateQueries({ queryKey: ["cau_lac_bo"] });
  };
  const trung = (e: { message: string; code?: string }) => e.code === "23505" || e.message.includes("duplicate");

  const them = async () => {
    if (!moi.ten.trim()) {
      toast.error("Vui lòng nhập tên đơn vị");
      return;
    }
    setBusy(true);
    const thuTu = Math.max(0, ...dsDonVi.filter((d) => d.Khoi === moi.khoi).map((d) => d.ThuTu)) + 1;
    const { error } = await dbMoi
      .from("don_vi_to_chuc")
      .insert({ Khoi: moi.khoi, TenDonVi: moi.ten.trim().slice(0, 100), ThuTu: thuTu });
    setBusy(false);
    if (error) {
      toast.error(trung(error) ? "Đơn vị này đã có trong khối" : "Chưa thêm được đơn vị, vui lòng thử lại");
      return;
    }
    toast.success("Đã thêm đơn vị");
    setMoi({ ...moi, ten: "" });
    lamMoi();
  };

  const luu = async (ma: number) => {
    const ten = sua[ma]?.trim();
    if (!ten) {
      toast.error("Tên đơn vị không được để trống");
      return;
    }
    const { error } = await dbMoi.from("don_vi_to_chuc").update({ TenDonVi: ten.slice(0, 100) }).eq("MaDonVi", ma);
    if (error) {
      toast.error(trung(error) ? "Tên này đã có trong khối" : "Chưa lưu được, vui lòng thử lại");
      return;
    }
    toast.success("Đã lưu");
    setSua(({ [ma]: _bo, ...rest }) => rest);
    lamMoi();
  };

  const xoa = async (ma: number) => {
    const { error } = await dbMoi.from("don_vi_to_chuc").delete().eq("MaDonVi", ma);
    if (error) {
      toast.error("Chưa xóa được đơn vị, vui lòng thử lại");
      return;
    }
    toast.success("Đã xóa đơn vị");
    lamMoi();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[calc(100vw-2rem)] max-w-2xl flex-col gap-4 overflow-hidden p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>Sơ đồ tổ chức Đoàn – Hội</DialogTitle>
          <p className="text-sm font-semibold text-muted-foreground">
            {dsDonVi.length} đơn vị
          </p>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
          {(Object.keys(NHAN_KHOI) as KhoiToChuc[]).map((k) => (
            <section key={k}>
              <h3 className="mb-1.5 text-sm font-extrabold uppercase tracking-wide text-primary">{NHAN_KHOI[k]}</h3>
              <ul className="divide-y rounded-xl border">
                {dsDonVi
                  .filter((d) => d.Khoi === k)
                  .map((d) => {
                    const dangSua = sua[d.MaNhom];
                    const so = dem(d.MaNhom);
                    return (
                      <li key={d.MaNhom} className="p-3">
                        {dangSua !== undefined ? (
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <Input
                              aria-label="Tên đơn vị"
                              value={dangSua}
                              maxLength={100}
                              autoFocus
                              onChange={(e) => setSua({ ...sua, [d.MaNhom]: e.target.value })}
                              onKeyDown={(e) => e.key === "Enter" && luu(d.MaNhom)}
                            />
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={() => setSua(({ [d.MaNhom]: _bo, ...r }) => r)}>
                                Hủy
                              </Button>
                              <Button size="sm" className="bg-primary font-bold" onClick={() => luu(d.MaNhom)}>
                                <Save className="h-4 w-4" /> Lưu tên
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1 break-words font-bold">{d.TenNhom}</div>
                            <span className="shrink-0 whitespace-nowrap rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground">
                              {so} CLB
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={"Đổi tên " + d.TenNhom}
                              title="Đổi tên"
                              onClick={() => setSua({ ...sua, [d.MaNhom]: d.TenNhom })}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={so > 0}
                              title={so > 0 ? "Đang có CLB thuộc đơn vị này" : "Xóa đơn vị"}
                              aria-label={"Xóa " + d.TenNhom}
                              className="text-destructive hover:text-destructive"
                              onClick={() => xoa(d.MaNhom)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
        <div className="shrink-0 rounded-xl border border-dashed bg-muted/40 p-3">
          <Label htmlFor="ten-don-vi-moi" className="font-bold">
            Thêm đơn vị mới
          </Label>
          <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr_auto]">
            <select
              aria-label="Khối"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={moi.khoi}
              onChange={(e) => setMoi({ ...moi, khoi: e.target.value as KhoiToChuc })}
            >
              {(Object.keys(NHAN_KHOI) as KhoiToChuc[]).map((k) => (
                <option key={k} value={k}>
                  {NHAN_KHOI[k]}
                </option>
              ))}
            </select>
            <Input
              id="ten-don-vi-moi"
              value={moi.ten}
              maxLength={100}
              onChange={(e) => setMoi({ ...moi, ten: e.target.value })}
            />
            <Button disabled={busy} onClick={them} className="bg-primary font-bold">
              <Plus className="h-4 w-4" /> Thêm đơn vị
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  club,
  account,
  onClose,
  onDeleted,
}: {
  club: CauLacBo | null;
  account?: string | undefined;
  onClose: () => void;
  onDeleted: (maCLB: number) => void;
}) {
  const remove = useServerFn(deleteClub);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!club) return;
    setBusy(true);
    try {
      await remove({ data: { maCLB: club.MaCLB } });
      toast.success("Đã xóa hồ sơ " + club.TenCLB);
      onDeleted(club.MaCLB);
      await qc.invalidateQueries();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!club} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa hồ sơ {club?.TenCLB}?</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 text-sm font-medium">
          <p>
            Thao tác này <b className="text-destructive">không thể hoàn tác</b>. Sẽ xóa vĩnh viễn:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Hồ sơ CLB và toàn bộ bài đăng, sự kiện của CLB</li>
            <li>Lịch sử kiểm duyệt và các yêu cầu cập nhật của CLB</li>
            <li>Lượt theo dõi CLB và lượt yêu thích sự kiện của CLB</li>
            <li>
              {account ? "Tài khoản đăng nhập: " + account : "Tài khoản đăng nhập của CLB (nếu có)"}
            </li>
          </ul>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button
            disabled={busy}
            onClick={confirm}
            className="bg-destructive font-bold text-destructive-foreground hover:bg-destructive/90"
          >
            <Trash2 className="h-4 w-4" /> {busy ? "Đang xóa..." : "Xóa vĩnh viễn"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
