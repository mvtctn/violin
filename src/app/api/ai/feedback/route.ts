import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { featureOnFor } from "@/lib/access";
import { getAppSecret } from "@/lib/app-secrets";
import { sql } from "@/lib/db";
import { getLimits } from "@/lib/flags";
import { ensureProfile, vnToday } from "@/lib/progress";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const noteSchema = z.object({
  targetNote: z.string().max(8),
  centsOff: z.number().min(-1200).max(1200),
  timingMs: z.number().min(-10000).max(10000),
  durationRatio: z.number().min(0).max(10),
  status: z.enum(["good", "warn", "bad"]),
});

const bodySchema = z.object({
  consent: z.literal(true),
  recordingId: z.string().uuid().optional(),
  songId: z.string().max(80).optional(),
  songTitle: z.string().max(120).optional(),
  lang: z.enum(["vi", "en"]).default("vi"),
  summary: z.object({
    durationSec: z.number().min(0).max(600),
    pitchScore: z.number().int().min(0).max(100),
    rhythmScore: z.number().int().min(0).max(100),
    toneScore: z.number().int().min(0).max(100),
    vibratoRateHz: z.number().min(0).max(20),
    vibratoWidthCents: z.number().min(0).max(300),
    pitchStability: z.number().min(0).max(100),
    scratchRatio: z.number().min(0).max(1),
    volumeEvenness: z.number().min(0).max(100),
    notes: z.array(noteSchema).max(64),
  }),
});


export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const [apiKey, featureOn, { aiPerDay }] = await Promise.all([
    getAppSecret("ANTHROPIC_API_KEY"),
    ensureProfile(user.id, user.email, user.name).then((p) => featureOnFor("ai_feedback", p)),
    getLimits(),
  ]);
  const enabled = Boolean(apiKey) && featureOn;
  const url = new URL(req.url);
  const rawRecId = url.searchParams.get("recordingId");
  let recId: string | null = null;
  if (rawRecId !== null) {
    const check = z.string().uuid().safeParse(rawRecId);
    if (!check.success) return json({ error: "bad_request" }, 400);
    recId = check.data;
  }
  const rows = recId
    ? await sql()`
        SELECT id, recording_id, song_id, lang, pitch_score, rhythm_score, tone_score, feedback_text, created_at
        FROM recording_feedback
        WHERE user_id = ${user.id} AND recording_id = ${recId}
        ORDER BY created_at DESC LIMIT 5`
    : await sql()`
        SELECT id, recording_id, song_id, lang, pitch_score, rhythm_score, tone_score, feedback_text, created_at
        FROM recording_feedback
        WHERE user_id = ${user.id}
        ORDER BY created_at DESC LIMIT 10`;
  const [usage] = await sql()<{ count: number }[]>`
    SELECT count FROM ai_usage WHERE user_id = ${user.id} AND usage_date = ${vnToday()}`;
  return json({ enabled, usedToday: usage?.count ?? 0, dailyLimit: aiPerDay, items: rows });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const rl = checkRateLimit(`ai:${user.id}`, 6, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const [apiKey, { aiPerDay }] = await Promise.all([getAppSecret("ANTHROPIC_API_KEY"), getLimits()]);
  if (!apiKey) {
    return json({ enabled: false, error: "not_configured" }, 200);
  }

  const db = sql();
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
  if (prof?.is_minor && prof.guardian_status !== "granted") {
    return json({ error: "guardian_consent_required" }, 403);
  }
  if (parsed.data.recordingId) {
    const [rec] = await db<{ id: string }[]>`SELECT id FROM recordings WHERE id = ${parsed.data.recordingId} AND user_id = ${user.id}`;
    if (!rec) return json({ error: "not_found" }, 404);
  }

  // Giới hạn số lần mỗi ngày của từng người (đặt ở trang quản trị)
  const [usage] = await db<{ count: number }[]>`
    INSERT INTO ai_usage (user_id, usage_date, count)
    VALUES (${user.id}, ${vnToday()}, 1)
    ON CONFLICT (user_id, usage_date)
    DO UPDATE SET count = ai_usage.count + 1
    RETURNING count`;
  if (usage && usage.count > aiPerDay) {
    return json({ error: "rate_limited", limit: aiPerDay }, 429);
  }

  const { lang, summary, songTitle } = parsed.data;
  const badNotes = summary.notes.filter((n) => n.status !== "good").slice(0, 8);
  const promptData = {
    piece: songTitle ?? "Free practice",
    durationSec: summary.durationSec,
    scores: { pitch: summary.pitchScore, rhythm: summary.rhythmScore, tone: summary.toneScore },
    vibrato: { rateHz: summary.vibratoRateHz, widthCents: summary.vibratoWidthCents },
    tone: { stability: summary.pitchStability, scratchRatio: summary.scratchRatio, evenness: summary.volumeEvenness },
    problemNotes: badNotes,
  };

  const systemPrompt =
    lang === "en"
      ? "You are a warm, dedicated classical violin teacher. Given ONLY numeric analysis JSON (no personal data), write concise, actionable feedback with: 1) 3 things done well, 2) 3 specific things to improve with concrete practice drills, 3) 1 encouraging closing sentence. Plain markdown, under 220 words."
      : "Bạn là giáo viên violin cổ điển tận tâm, ấm áp. Dựa chỉ trên số liệu phân tích JSON (không có dữ liệu cá nhân), hãy nhận xét ngắn gọn, thiết thực bằng tiếng Việt gồm: 1) 3 điểm làm tốt, 2) 3 điểm cần sửa kèm bài tập cụ thể, 3) 1 câu động viên cuối. Markdown đơn giản, dưới 220 từ.";

  const refundUsage = async () => {
    await db`
      UPDATE ai_usage SET count = GREATEST(0, count - 1)
      WHERE user_id = ${user.id} AND usage_date = ${vnToday()}`;
  };

  try {
    const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 600,
        system: systemPrompt,
        messages: [{ role: "user", content: JSON.stringify(promptData) }],
      }),
    });
    if (!resp.ok) {
      await refundUsage();
      return json({ enabled: true, error: "ai_unavailable" }, 502);
    }
    const data = (await resp.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.find((c) => c.type === "text")?.text?.trim() ?? "";

    const [saved] = await db<{ id: string }[]>`
      INSERT INTO recording_feedback (recording_id, user_id, song_id, lang, pitch_score, rhythm_score, tone_score, summary_json, feedback_text)
      VALUES (${parsed.data.recordingId ?? null}, ${user.id}, ${parsed.data.songId ?? null}, ${lang}, ${summary.pitchScore}, ${summary.rhythmScore}, ${summary.toneScore}, ${JSON.stringify(summary)}::text::jsonb, ${text})
      RETURNING id`;

    return json({ enabled: true, id: saved?.id, feedback: text, usedToday: usage?.count ?? 1, dailyLimit: aiPerDay });
  } catch {
    await refundUsage().catch(() => undefined);
    return json({ enabled: true, error: "ai_unavailable" }, 502);
  }
}
