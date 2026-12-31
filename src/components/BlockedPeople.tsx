"use client";
import { useCallback, useEffect, useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { BlockButton } from "./ReportUser";

type Person = { user_id: string; display_name: string };

/** Danh sách người mình đã chặn, ở Hồ sơ → Dữ liệu. Chưa chặn ai thì không hiện. */
export function BlockedPeople() {
  const en = useLang() === "en";
  const [people, setPeople] = useState<Person[]>([]);
  const load = useCallback(async () => {
    const r = await fetch("/api/blocks", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setPeople(((await r.json()) as { blocks: Person[] }).blocks);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  if (!people.length) return null;
  return (
    <div className="rounded-2xl bg-night p-4">
      <div className="text-sm font-semibold">{en ? "Blocked people" : "Người bạn đã chặn"}</div>
      {people.map((p) => (
        <div key={p.user_id} className="mt-1 flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 truncate">{p.display_name}</span>
          <BlockButton userId={p.user_id} blocked onChange={() => void load()} />
        </div>
      ))}
    </div>
  );
}
