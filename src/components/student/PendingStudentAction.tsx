import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { isSchoolEmail, useAuth } from "@/lib/auth";
import { useToggleTheoDoi, useToggleYeuThich } from "@/lib/data";
import { replayStudentAction, validStudentReturnTo } from "@/lib/student-login-intent";

/** Resume only after the student has returned from the login page. */
export function PendingStudentAction() {
  const { ready, vaiTro, biKhoa, session } = useAuth();
  const location = useRouterState({ select: (s) => s.location.href });
  const { mutateAsync: follow } = useToggleTheoDoi();
  const { mutateAsync: favorite } = useToggleYeuThich();

  useEffect(() => {
    if (!ready || vaiTro !== "SinhVien" || biKhoa || !isSchoolEmail(session?.user.email ?? "") || !validStudentReturnTo(location) ||
      sessionStorage.getItem("returnTo")) return;
    void replayStudentAction((action) => action.type === "follow"
      ? follow({ maCLB: action.maCLB, theoDoi: true })
      : favorite({ maBaiDang: action.maSuKien, yeuThich: true }))
      .catch(() => { /* The shared mutations already show the failure toast. */ });
  }, [ready, vaiTro, biKhoa, session, location, follow, favorite]);

  return null;
}