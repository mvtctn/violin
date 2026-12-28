"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics-client";
import { saveTrial, takeTrial } from "@/lib/trial";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

/** Ghi kết quả học thử vào tài khoản sau khi đăng ký. Máy chủ tự chấm lại các câu trả lời. */
export function ClaimTrial() {
  const router = useRouter();
  const en = useLang() === "en";
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const trial = takeTrial();
    if (!trial) return;
    fetch("/api/progress/lesson", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId: trial.lessonId, score: 0, answers: trial.answers }),
    })
      .then(async (res) => {
        // Lỗi tạm thời thì để lần sau thử lại; bị từ chối (4xx) thì bỏ
        if (res.status >= 500 || res.status === 429) return void saveTrial(trial);
        const d = (await res.json().catch(() => null)) as { passed?: boolean } | null;
        if (!res.ok || !d?.passed) return;
        track("trial_saved");
        setSaved(true);
        router.refresh();
      })
      .catch(() => void saveTrial(trial));
  }, [router]);

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 6000);
    return () => clearTimeout(id);
  }, [saved]);

  if (!saved) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-[calc(5rem+var(--sat))] z-50 flex justify-center px-4">
      <div className="card flex items-center gap-3 border-teal/40 bg-night/95 px-5 py-3 text-sm shadow-2xl">
        <Icon name="check" className="h-5 w-5 shrink-0 text-teal" />
        {en ? "Your trial of Lesson 1 is saved. Lesson 2 is open." : "Đã lưu kết quả học thử Bài 1. Bài 2 đã mở."}
      </div>
    </div>
  );
}
