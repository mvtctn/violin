import "server-only";
import { sql } from "@/lib/db";
import type { ArrangeDoc } from "./types";

export type SavedArrangement = { id: string; title: string; doc: ArrangeDoc; updated_at: string };
export const MAX_ARRANGEMENTS = 50;

export async function listArrangements(userId: string): Promise<SavedArrangement[]> {
  return sql()<SavedArrangement[]>`
    SELECT id, title, doc, updated_at::text FROM arrangements
    WHERE user_id = ${userId} ORDER BY updated_at DESC LIMIT ${MAX_ARRANGEMENTS}`;
}
