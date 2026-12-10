import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearStudentLoginIntent, replayStudentAction, saveStudentLoginIntent,
  takeStudentReturnTo, validStudentReturnTo,
} from "@/lib/student-login-intent";

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, "", "/cau-lac-bo/8?tab=tin-tuc");
});

describe("Student login intent", () => {
  it("saves the current page including search and the requested club", () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    expect(takeStudentReturnTo()).toBe("/cau-lac-bo/8?tab=tin-tuc");
    expect(sessionStorage.getItem("returnTo")).toBeNull();
    expect(JSON.parse(sessionStorage.getItem("pendingAction") ?? "null")).toEqual({ type: "follow", maCLB: 8 });
  });

  it("header login saves the page without reusing an earlier action", () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    saveStudentLoginIntent();
    expect(sessionStorage.getItem("returnTo")).toBe("/cau-lac-bo/8?tab=tin-tuc");
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it.each(["/dang-nhap", "/dang-nhap?x=1", "/dang-nhap-clb", "/admin", "/admin/clb", "/clb", "/clb/bai-dang", "//example.com", "https://example.com", "/\\example.com", "/%2fexample.com", "/%61dmin", "/a/../admin", "/%", "relative"])("rejects unsafe return path %s", (path) => {
    expect(validStudentReturnTo(path)).toBe(false);
    sessionStorage.setItem("returnTo", path);
    sessionStorage.setItem("pendingAction", '{"type":"follow","maCLB":8}');
    expect(takeStudentReturnTo()).toBeNull();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it("does not overwrite the return page while on student login", () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    window.history.replaceState(null, "", "/dang-nhap");
    saveStudentLoginIntent();
    expect(sessionStorage.getItem("returnTo")).toBe("/cau-lac-bo/8?tab=tin-tuc");
  });

  it("cancel or failed login clears both saved values", () => {
    saveStudentLoginIntent({ type: "favorite", maSuKien: 12 });
    clearStudentLoginIntent();
    expect(sessionStorage.getItem("returnTo")).toBeNull();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it.each([
    { type: "follow" as const, maCLB: 8 },
    { type: "favorite" as const, maSuKien: 12 },
  ])("replays $type exactly once even while the request is in flight", async (action) => {
    saveStudentLoginIntent(action);
    takeStudentReturnTo();
    const execute = vi.fn(async () => Promise.resolve());
    await Promise.all([replayStudentAction(execute), replayStudentAction(execute)]);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(action);
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });

  it("does not retry a failed action automatically", async () => {
    saveStudentLoginIntent({ type: "follow", maCLB: 8 });
    const execute = vi.fn(async () => { throw new Error("request failed"); });
    await expect(replayStudentAction(execute)).rejects.toThrow("request failed");
    await replayStudentAction(execute);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it.each(['not-json', '{"type":"follow","maCLB":-1}', '{"type":"favorite","maSuKien":"12"}'])("discards malformed actions: %s", async (raw) => {
    sessionStorage.setItem("pendingAction", raw);
    const execute = vi.fn();
    await replayStudentAction(execute);
    expect(execute).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("pendingAction")).toBeNull();
  });
});