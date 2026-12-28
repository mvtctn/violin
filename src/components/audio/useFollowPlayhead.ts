"use client";
import { useEffect, type RefObject } from "react";
import type { Playhead } from "@/lib/audio/playhead";
import { beatToStaffX, staffScale, type StaffLayout } from "../MusicArt";

/** Người dùng vừa tự cuộn khuông nhạc thì để yên một lát rồi mới cuộn theo con trỏ tiếp. */
const HANDS_OFF_MS = 2500;

/** Cuộn ngang khung chứa khuông nhạc để con trỏ luôn ở khoảng 1/3 bên trái. */
export function useFollowPlayhead(box: RefObject<HTMLElement | null>, layout: StaffLayout, playhead: Playhead, on: boolean) {
  useEffect(() => {
    const el = box.current;
    const svg = el?.querySelector("svg");
    if (!on || !el || !svg) return;
    let scale = 0;
    let viewW = 0;
    let heldUntil = 0;
    let touching = false;
    const follow = () => {
      if (!scale || touching || performance.now() < heldUntil) return;
      const x = beatToStaffX(layout, playhead.get()) * scale;
      const left = Math.max(0, x - viewW / 3);
      // Đọc scrollLeft ở mỗi khung hình là rẻ; ghi thì mới buộc vẽ lại
      if (Math.abs(el.scrollLeft - left) >= 1) el.scrollLeft = left;
    };
    const ro = new ResizeObserver(() => {
      scale = staffScale(svg, layout.width);
      viewW = el.clientWidth;
      follow();
    });
    ro.observe(svg);
    ro.observe(el);
    const hold = () => (heldUntil = performance.now() + HANDS_OFF_MS);
    const down = () => {
      touching = true;
    };
    const up = () => {
      if (touching) hold();
      touching = false;
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    el.addEventListener("wheel", hold, { passive: true });
    const off = playhead.subscribe(follow);
    return () => {
      off();
      ro.disconnect();
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
      el.removeEventListener("wheel", hold);
    };
  }, [box, layout, playhead, on]);
}
