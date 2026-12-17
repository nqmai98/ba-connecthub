import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  NHAN_LOAI_SU_KIEN,
  NHAN_TRANG_THAI_DIEN_RA,
  useSuKien,
  type LoaiSuKien,
  type TrangThaiDienRa,
} from "@/lib/data";
import { Empty, EventCard, GridSkeleton, Page } from "@/components/common";
import { Button } from "@/components/ui/button";
import { vanBanThuan } from "@/lib/noi-dung";
import { FilterChip, FilterGroup, ResultBar, SearchBar, boDau } from "@/components/student/Filters";

export const Route = createFileRoute("/su-kien")({
  head: () => ({
    meta: [
      { title: "Sự kiện – BAV CLUBS" },
      {
        name: "description",
        content:
          "Các sự kiện học thuật và phi học thuật do câu lạc bộ tại Học viện Ngân hàng tổ chức.",
      },
      { property: "og:title", content: "Sự kiện – BAV CLUBS" },
      {
        property: "og:description",
        content: "Các sự kiện do câu lạc bộ tại Học viện Ngân hàng tổ chức.",
      },
    ],
  }),
  component: EventsPage,
});

function EventsPage() {
  const [thoiGian, setThoiGian] = useState<TrangThaiDienRa | "TatCa">("TatCa");
  const [loai, setLoai] = useState<LoaiSuKien | "TatCa">("TatCa");
  const [q, setQ] = useState("");
  // Lấy mọi sự kiện đã duyệt (kể cả đã diễn ra), lọc trạng thái ở trình duyệt
  const { data, isLoading } = useSuKien();

  const theoTuKhoa = useMemo(() => {
    const k = boDau(q);
    if (!k) return data ?? [];
    return (data ?? []).filter((e) =>
      boDau(`${e.TieuDe} ${vanBanThuan(e.NoiDung)} ${e.DiaDiem ?? ""} ${e.cau_lac_bo?.TenCLB ?? ""}`).includes(k),
    );
  }, [data, q]);

  const theoLoai = useMemo(
    () => theoTuKhoa.filter((e) => loai === "TatCa" || e.LoaiSuKien === loai),
    [theoTuKhoa, loai],
  );

  // Thứ tự hiển thị: đang diễn ra → sắp diễn ra (gần nhất trước) → đã diễn ra (mới kết thúc trước)
  const list = useMemo(() => {
    const hang: Record<TrangThaiDienRa, number> = { DangDienRa: 0, SapDienRa: 1, DaDienRa: 2 };
    const t = (s: string) => new Date(s).getTime();
    return theoLoai
      .filter((e) => thoiGian === "TatCa" || e.TrangThaiDienRa === thoiGian)
      .sort(
        (a, b) =>
          hang[a.TrangThaiDienRa] - hang[b.TrangThaiDienRa] ||
          (a.TrangThaiDienRa === "DaDienRa"
            ? t(b.ThoiGianKetThuc) - t(a.ThoiGianKetThuc)
            : t(a.ThoiGianBatDau) - t(b.ThoiGianBatDau)),
      );
  }, [theoLoai, thoiGian]);

  const dangLoc = !!q || loai !== "TatCa" || thoiGian !== "TatCa";
  const xoaLoc = () => {
    setQ("");
    setLoai("TatCa");
    setThoiGian("TatCa");
  };

  return (
    <Page title="Sự kiện" subtitle="Bấm ☆ Yêu thích để lưu sự kiện vào lịch cá nhân">
      <div className="mb-6 space-y-4 rounded-2xl border border-white/70 bg-card/80 p-4 shadow-[var(--shadow-soft)] backdrop-blur sm:p-5">
        <SearchBar value={q} onSearch={setQ} placeholder="Tìm theo tên sự kiện, địa điểm hoặc CLB tổ chức..." />
        <FilterGroup label="Thời gian">
          <FilterChip active={thoiGian === "TatCa"} count={theoLoai.length} onClick={() => setThoiGian("TatCa")}>
            Tất cả
          </FilterChip>
          {(["DangDienRa", "SapDienRa", "DaDienRa"] as TrangThaiDienRa[]).map((t) => (
            <FilterChip
              key={t}
              active={thoiGian === t}
              count={theoLoai.filter((e) => e.TrangThaiDienRa === t).length}
              onClick={() => setThoiGian(t)}
            >
              {NHAN_TRANG_THAI_DIEN_RA[t]}
            </FilterChip>
          ))}
        </FilterGroup>
        <FilterGroup label="Loại sự kiện">
          <FilterChip active={loai === "TatCa"} count={theoTuKhoa.length} onClick={() => setLoai("TatCa")}>
            Tất cả
          </FilterChip>
          {(Object.keys(NHAN_LOAI_SU_KIEN) as LoaiSuKien[]).map((t) => (
            <FilterChip
              key={t}
              active={loai === t}
              count={theoTuKhoa.filter((e) => e.LoaiSuKien === t).length}
              onClick={() => setLoai(t)}
            >
              {NHAN_LOAI_SU_KIEN[t]}
            </FilterChip>
          ))}
        </FilterGroup>
      </div>

      {isLoading ? (
        <GridSkeleton />
      ) : (
        <>
          <ResultBar count={list.length} unit="sự kiện" filtering={dangLoc} onClear={xoaLoc} />
          {list.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((e) => (
                <EventCard key={e.MaBaiDang} suKien={e} />
              ))}
            </div>
          ) : (
            <Empty
              text={dangLoc ? "Không tìm thấy sự kiện phù hợp" : "Chưa có sự kiện nào"}
              action={
                dangLoc ? (
                  <Button variant="outline" onClick={xoaLoc}>
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          )}
        </>
      )}
    </Page>
  );
}
