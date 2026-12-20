"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n-client";

type Recital = { id: string; title: string; share_code: string; active: boolean };
type RecItem = { id: string; title: string };

export function RecitalsManager() {
  const lang = useLang();
  const en = lang === "en";
  const [items, setItems] = useState<Recital[]>([]);
  const [recs, setRecs] = useState<RecItem[]>([]);
  const [selRec, setSelRec] = useState("");
  const [title, setTitle] = useState("");

  async function load() {
    const [d1, d2] = await Promise.all([
      fetch("/api/recitals").then((r) => r.json()).catch(() => ({ items: [] })),
      fetch("/api/recordings").then((r) => r.json()).catch(() => ({ items: [] })),
    ]);
    setItems(d1.items ?? []);
    setRecs(d2.items ?? []);
    if (!selRec && d2.items?.length) setSelRec(d2.items[0].id);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create() {
    if (!selRec || !title.trim()) return;
    await api("/api/recitals", "POST", { recordingId: selRec, title });
    setTitle("");
    await load();
  }

  async function toggle(r: Recital) {
    await api("/api/recitals", "PATCH", { id: r.id, active: !r.active });
    await load();
  }

  return (
    <div className="card space-y-4 p-5">
      <h2 className="font-display text-xl text-gold">{en ? "Virtual Recital Share Links" : "Buổi biểu diễn ảo (chia sẻ riêng tư)"}</h2>
      {recs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <select value={selRec} onChange={(e) => setSelRec(e.target.value)} className="input max-w-xs text-sm">
            {recs.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={en ? "Recital title…" : "Tên buổi biểu diễn…"} className="input flex-1 text-sm" />
          <button type="button" onClick={create} className="btn btn-gold !py-2 text-xs">{en ? "Create link" : "Tạo link chia sẻ"}</button>
        </div>
      )}
      {items.length > 0 && (
        <ul className="divide-y divide-white/5 text-xs">
          {items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <Link href={`/recital/${r.share_code}`} className="font-semibold text-gold underline">{r.title}</Link>
                <span className="ml-2 text-muted">({r.active ? (en ? "Shared" : "Đang mở") : (en ? "Disabled" : "Đã tắt")})</span>
              </div>
              <button type="button" onClick={() => toggle(r)} className="btn btn-ghost !py-1 text-xs">
                {r.active ? (en ? "Disable share" : "Tắt chia sẻ") : (en ? "Enable share" : "Bật chia sẻ")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
