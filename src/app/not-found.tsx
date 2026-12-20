import Link from "next/link";
import { getLang } from "@/i18n/server";

export default async function NotFound() {
  const en = (await getLang()) === "en";
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <div className="font-display text-8xl text-gold">404</div>
        <h1 className="mt-2 font-display text-3xl">{en ? "This note isn’t on the staff" : "Nốt này không có trên khuông nhạc"}</h1>
        <Link href="/" className="btn btn-gold mt-6">
          {en ? "Back to home" : "Về trang chủ"}
        </Link>
      </div>
    </main>
  );
}
