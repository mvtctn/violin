import { z } from "zod";
import { MAX_BARS, MAX_NOTES, STYLES, VIOLIN_HIGH, VIOLIN_LOW } from "./types";

const quarter = (n: number) => Number.isInteger(n * 4);

/** Kiểm tra dữ liệu bản phối do trình duyệt gửi lên. */
export const arrangeDocSchema = z.object({
  v: z.literal(1),
  notes: z
    .array(
      z.object({
        s: z.number().min(0).max(MAX_BARS * 4).refine(quarter),
        d: z.number().min(0.25).max(64).refine(quarter),
        m: z.number().int().min(VIOLIN_LOW).max(VIOLIN_HIGH),
      }),
    )
    .min(1)
    .max(MAX_NOTES),
  bpm: z.number().int().min(40).max(200),
  beatsPerBar: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  key: z.object({ tonic: z.number().int().min(0).max(11), mode: z.enum(["major", "minor"]) }),
  style: z.enum(STYLES),
  intro: z.boolean(),
  repeat: z.boolean(),
  chords: z
    .record(z.string().regex(/^\d{1,3}$/), z.string().regex(/^[A-G][#b]?(m|7|dim)?( [A-G][#b]?(m|7|dim)?)?$/))
    .refine((c) => Object.keys(c).length <= MAX_BARS),
});

export const arrangementSchema = z.object({ title: z.string().trim().min(1).max(80), doc: arrangeDocSchema });
export const arrangementPatchSchema = arrangementSchema.partial().refine((b) => b.title !== undefined || b.doc !== undefined);
