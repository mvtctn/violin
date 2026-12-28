import { getLang } from "@/i18n/server";
import { Icon } from "@/components/art/Icons";
import { RetryButton } from "@/components/RetryButton";

const TOOLS = [
  { href: "/len-day-violin", icon: "tuner", vi: "Lên dây đàn", en: "Tuner" },
  { href: "/metronome", icon: "metronome", vi: "Máy đếm nhịp", en: "Metronome" },
  { href: "/am-giai-violin", icon: "note", vi: "Âm giai", en: "Scales" },
];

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
            ? "Lessons and songs need a connection. These tools work without one:"
            : "Bài học và bản nhạc cần có mạng. Các công cụ này vẫn dùng được:"}
        </p>
        <div className="mx-auto mt-5 grid max-w-sm grid-cols-3 gap-2">
          {TOOLS.map((x) => (
            // Thẻ a chứ không phải Link: Link phải hỏi máy chủ trước khi chuyển trang
            <a key={x.href} href={x.href} className="card flex flex-col items-center gap-2 px-2 py-4 text-sm font-semibold">
              <Icon name={x.icon} className="h-6 w-6 text-gold" />
              {en ? x.en : x.vi}
            </a>
          ))}
        </div>
        <div className="mt-6">
          <RetryButton>{en ? "Try again" : "Thử lại"}</RetryButton>
        </div>
      </div>
    </main>
  );
}
