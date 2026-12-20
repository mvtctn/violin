import Link from "next/link";
import { getLang } from "@/i18n/server";
import { Icon } from "@/components/art/Icons";

export async function generateMetadata() {
  const lang = await getLang();
  return { title: lang === "en" ? "Offline" : "Ngoại tuyến", robots: { index: false } };
}

export default async function Offline() {
  const en = (await getLang()) === "en";
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15 text-gold">
          <Icon name="violin" className="h-9 w-9" />
        </span>
        <h1 className="mt-4 font-display text-3xl">{en ? "You are offline" : "Bạn đang ngoại tuyến"}</h1>
        <p className="mt-2 text-muted">
          {en
            ? "Reconnect to sync your progress. Meanwhile, the tuner still works if you opened it earlier."
            : "Kết nối mạng để đồng bộ tiến độ. Trong lúc chờ, tuner lên dây vẫn dùng được nếu đã mở trước đó."}
        </p>
        <Link href="/len-day-violin" className="btn btn-gold mt-6">
          {en ? "Open tuner" : "Mở tuner"}
        </Link>
      </div>
    </main>
  );
}
