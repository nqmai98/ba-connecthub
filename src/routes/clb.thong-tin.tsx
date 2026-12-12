import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Card, Empty, GridSkeleton, Page, RoleGate } from "@/components/common";
import { ClubForm, clbSangDraft } from "@/components/forms";
import { useCLBCuaToi } from "@/lib/data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/clb/thong-tin")({
  head: () => ({
    meta: [
      { title: "Thông tin CLB – BAV CLUBS" },
      { name: "description", content: "Gửi yêu cầu cập nhật thông tin giới thiệu câu lạc bộ." },
      { property: "og:title", content: "Thông tin CLB – BAV CLUBS" },
      {
        property: "og:description",
        content: "Gửi yêu cầu cập nhật thông tin giới thiệu câu lạc bộ.",
      },
    ],
  }),
  component: () => (
    <RoleGate vaiTro={["DaiDienCLB"]}>
      <ClubInfo />
    </RoleGate>
  ),
});

function ClubInfo() {
  const { club, isLoading } = useCLBCuaToi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [thanhCong, setThanhCong] = useState(false);
  const denYeuCau = () => navigate({ to: "/clb/yeu-cau" });

  // Gửi thành công: hiện thông báo rồi tự chuyển sang trang Yêu cầu cập nhật sau 3 giây
  useEffect(() => {
    if (!thanhCong) return;
    const t = setTimeout(denYeuCau, 3000);
    return () => clearTimeout(t);
  }, [thanhCong]);

  return (
    <Page
      title="Thông tin CLB"
      subtitle="Thay đổi được gửi tới Quản trị viên duyệt trước khi công khai"
      actions={
        <Button asChild variant="outline">
          <Link to="/clb/yeu-cau">Xem các yêu cầu đã gửi</Link>
        </Button>
      }
    >
      {isLoading ? (
        <GridSkeleton n={1} />
      ) : !club ? (
        <Empty text="Tài khoản chưa được gán CLB nào" />
      ) : (
        <Card className="max-w-3xl">
          <ClubForm
            key={club.MaCLB}
            initial={clbSangDraft(club)}
            cheDo="yeu-cau"
            onSaved={() => {
              void qc.invalidateQueries({ queryKey: ["yeu_cau_cua_clb"] });
              setThanhCong(true);
            }}
          />
        </Card>
      )}

      <Dialog open={thanhCong} onOpenChange={(o) => !o && denYeuCau()}>
        <DialogContent className="max-w-sm text-center sm:max-w-sm">
          <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
          <DialogTitle className="text-xl">Gửi yêu cầu thành công</DialogTitle>
          <DialogDescription className="font-semibold">
            Yêu cầu cập nhật thông tin CLB đã được gửi tới Quản trị viên và đang chờ duyệt.
          </DialogDescription>
          <Button className="mt-2 w-full bg-primary font-bold" onClick={denYeuCau}>
            Xem yêu cầu cập nhật
          </Button>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
