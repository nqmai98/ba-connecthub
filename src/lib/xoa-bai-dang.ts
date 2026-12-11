import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Xóa một bài đăng / sự kiện (Quản trị viên hoặc Đại diện CLB của bài đó – theo RLS bai_dang_xoa).
 * Thông tin sự kiện, lịch sử kiểm duyệt, lượt xem đi kèm được CSDL xóa theo (ON DELETE CASCADE).
 */
export function useXoaBaiDang() {
  const qc = useQueryClient();
  return async (maBaiDang: number, laSuKien: boolean) => {
    const ten = laSuKien ? "sự kiện" : "bài đăng";
    const { data, error } = await supabase.from("bai_dang").delete().eq("MaBaiDang", maBaiDang).select("MaBaiDang");
    if (error || !data?.length) {
      toast.error(`Xóa ${ten} thất bại` + (error ? ": " + error.message : ": bạn không có quyền xóa"));
      return false;
    }
    toast.success(`Đã xóa ${ten}`);
    for (const k of [
      "bai_dang_cua_toi",
      "kiem-duyet-bai",
      "admin-viec-cho",
      "admin-dashboard",
      "su_kien",
      "bai_dang_clb",
      "bai_viet_noi_bat",
      "tong-quan-clb",
      "yeu_thich",
      "tuong_tac",
    ])
      void qc.invalidateQueries({ queryKey: [k] });
    return true;
  };
}
