import "server-only";
import { BoundedTtlCache, cached } from "./cache";
import { sql } from "./db";
import type { BoardRow } from "@/components/pages/LeaderboardView";

type Row = Omit<BoardRow, "isMe"> & { user_id: string };

type LeaderboardSnapshot = { rows: Row[]; total_users: number };
const gLb = globalThis as unknown as { __violinLbCache?: BoundedTtlCache<LeaderboardSnapshot> };
function lbCache() {
  if (!gLb.__violinLbCache) gLb.__violinLbCache = new BoundedTtlCache<LeaderboardSnapshot>(2, 60_000);
  return gLb.__violinLbCache;
}

/** 50 người đầu bảng và vị trí của người đang xem. Không trả mã tài khoản của người khác ra ngoài. */
export async function leaderboardFor(userId: string): Promise<{ rows: BoardRow[]; total: number; me: BoardRow | null; myPos: number | null }> {
  const { rows, total_users } = await cached(lbCache(), "top50", async () => {
    const [topRows, countRows] = await Promise.all([
      sql()<Row[]>`
        SELECT
          p.user_id,
          CASE
            WHEN p.show_on_leaderboard AND NOT p.is_minor THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
            ELSE 'Violinist #' || substr(p.user_id, 1, 4)
          END AS name,
          p.xp,
          p.streak,
          p.best_streak,
          p.total_minutes,
          to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
          COALESCE((SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = p.user_id AND lp.status = 'completed'), 0) AS lessons_done,
          COALESCE((SELECT count(*)::int FROM achievements a WHERE a.user_id = p.user_id), 0) AS badges_count,
          COALESCE((
            SELECT max(NULLIF(regexp_replace(ta.level_id, '[^0-9]', '', 'g'), '')::int)
            FROM test_attempts ta
            WHERE ta.user_id = p.user_id AND ta.passed = true
          ), 0) AS max_passed_order
        FROM profiles p
        WHERE p.user_id <> '__deleted_user__' AND NOT p.is_minor
        ORDER BY p.xp DESC, p.streak DESC, p.total_minutes DESC, p.created_at ASC
        LIMIT 50
      `,
      sql()<{ total_users: number }[]>`SELECT count(*)::int AS total_users FROM profiles WHERE user_id <> '__deleted_user__' AND NOT is_minor`,
    ]);
    return { rows: topRows, total_users: countRows[0]?.total_users ?? 0 };
  });

  const myIndex = rows.findIndex((r) => r.user_id === userId);
  let me = myIndex >= 0 ? rows[myIndex] : null;
  let myPos = myIndex >= 0 ? myIndex + 1 : null;
  if (!me) {
    const [myRow] = await sql()<Row[]>`
      SELECT
        p.user_id,
        CASE
          WHEN p.show_on_leaderboard AND NOT p.is_minor THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
          ELSE 'Violinist #' || substr(p.user_id, 1, 4)
        END AS name,
        p.xp,
        p.streak,
        p.best_streak,
        p.total_minutes,
        to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
        0 AS lessons_done,
        0 AS badges_count,
        0 AS max_passed_order
      FROM profiles p
      WHERE p.user_id = ${userId} AND p.user_id <> '__deleted_user__' AND NOT p.is_minor
    `;
    if (myRow) {
      const [rankRow] = await sql()<{ pos: number }[]>`
        SELECT (count(*)::int + 1) AS pos
        FROM profiles
        WHERE user_id <> '__deleted_user__' AND NOT is_minor AND xp > ${myRow.xp}
      `;
      me = myRow;
      myPos = rankRow?.pos ?? null;
    }
  }

  const pub = ({ user_id, ...r }: Row): BoardRow => ({ ...r, isMe: user_id === userId });
  return { rows: rows.map(pub), total: total_users, me: me && pub(me), myPos };
}
