import "server-only";
import postgres from "postgres";

const g = globalThis as unknown as { __violinSql?: ReturnType<typeof postgres> };

/** Kết nối Postgres do Vigebit cấp (DATABASE_URL). Role app tối đa 5 kết nối nên pool giữ 4. */
export function sql() {
  if (!g.__violinSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Thiếu DATABASE_URL");
    g.__violinSql = postgres(url, {
      max: 4,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
      connection: { statement_timeout: 15_000 },
    });
  }
  return g.__violinSql;
}
