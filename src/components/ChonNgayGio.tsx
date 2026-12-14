import { useState } from "react";
import { vi } from "date-fns/locale";
import { CalendarDays, Clock } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Chọn ngày giờ bằng lịch (không gõ tay).
 * value / onChange dùng chuỗi giờ địa phương dạng "YYYY-MM-DDTHH:mm" (như input datetime-local).
 * Không cho chọn thời điểm trước `min` (mặc định: bây giờ).
 */
const BUOC_PHUT = 5;
const pad = (n: number) => String(n).padStart(2, "0");
const sangChuoi = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const docChuoi = (s: string) => (s ? new Date(s) : null);
const dauNgay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const cungNgay = (a: Date, b: Date) => dauNgay(a).getTime() === dauNgay(b).getTime();

/** Mốc nhỏ nhất làm tròn lên bội số 5 phút tiếp theo. */
function lamTronLen(d: Date) {
  const r = new Date(d);
  r.setSeconds(0, 0);
  const du = r.getMinutes() % BUOC_PHUT;
  r.setMinutes(r.getMinutes() + (du ? BUOC_PHUT - du : BUOC_PHUT));
  return r;
}

export function ChonNgayGio({
  value,
  onChange,
  min,
  loi,
  placeholder = "Chọn ngày và giờ",
}: {
  value: string;
  onChange: (v: string) => void;
  min?: Date | undefined;
  loi?: boolean | undefined;
  placeholder?: string | undefined;
}) {
  const [mo, setMo] = useState(false);
  const chon = docChuoi(value);
  const moc = lamTronLen(min && min > new Date() ? min : new Date());

  /** Ghép ngày + giờ, nếu sớm hơn mốc nhỏ nhất thì đẩy lên mốc đó. */
  const dat = (ngay: Date, gio: number, phut: number) => {
    const d = new Date(ngay.getFullYear(), ngay.getMonth(), ngay.getDate(), gio, phut);
    onChange(sangChuoi(d < moc ? moc : d));
  };

  const gioHienTai = chon?.getHours() ?? moc.getHours();
  const phutHienTai = chon?.getMinutes() ?? moc.getMinutes();
  const ngayChon = chon ?? null;
  const laNgayMoc = !!ngayChon && cungNgay(ngayChon, moc);

  return (
    <Popover open={mo} onOpenChange={setMo}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-md border bg-background px-3 text-left text-sm",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            !chon && "text-muted-foreground",
            loi && "border-destructive ring-1 ring-destructive",
          )}
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="flex-1 truncate">
            {chon
              ? `${pad(chon.getDate())}/${pad(chon.getMonth() + 1)}/${chon.getFullYear()} · ${pad(chon.getHours())}:${pad(chon.getMinutes())}`
              : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          locale={vi}
          selected={ngayChon ?? undefined}
          defaultMonth={ngayChon ?? moc}
          disabled={{ before: dauNgay(moc) }}
          onSelect={(d) => d && dat(d, gioHienTai, phutHienTai)}
        />
        <div className="flex items-center gap-2 border-t px-3 py-2.5">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-bold">Giờ</span>
          <select
            aria-label="Giờ"
            disabled={!ngayChon}
            value={gioHienTai}
            onChange={(e) => ngayChon && dat(ngayChon, Number(e.target.value), phutHienTai)}
            className="h-9 rounded-md border bg-background px-2 text-sm font-semibold disabled:opacity-50"
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h} disabled={laNgayMoc && h < moc.getHours()}>
                {pad(h)}
              </option>
            ))}
          </select>
          <span className="font-bold">:</span>
          <select
            aria-label="Phút"
            disabled={!ngayChon}
            value={phutHienTai - (phutHienTai % BUOC_PHUT)}
            onChange={(e) => ngayChon && dat(ngayChon, gioHienTai, Number(e.target.value))}
            className="h-9 rounded-md border bg-background px-2 text-sm font-semibold disabled:opacity-50"
          >
            {Array.from({ length: 60 / BUOC_PHUT }, (_, i) => i * BUOC_PHUT).map((m) => (
              <option
                key={m}
                value={m}
                disabled={laNgayMoc && gioHienTai === moc.getHours() && m < moc.getMinutes()}
              >
                {pad(m)}
              </option>
            ))}
          </select>
          <Button type="button" size="sm" className="ml-auto bg-primary font-bold" onClick={() => setMo(false)}>
            Xong
          </Button>
        </div>
        {!ngayChon && <p className="px-3 pb-2.5 text-xs font-semibold text-muted-foreground">Chọn ngày trước, rồi chọn giờ</p>}
      </PopoverContent>
    </Popover>
  );
}
