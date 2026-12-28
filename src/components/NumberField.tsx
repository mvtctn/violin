"use client";
import { useState } from "react";

/**
 * Ô nhập số cho màn hình cảm ứng: xóa trắng và gõ dở được, chỉ báo ra khi số nằm trong khoảng cho phép,
 * rời ô thì đưa về số hợp lệ gần nhất.
 */
export function NumberField({
  value,
  min,
  max,
  onChange,
  ...rest
}: Omit<React.ComponentProps<"input">, "value" | "onChange" | "min" | "max" | "type"> & { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="number"
      // Bàn phím số của iPhone không có dấu trừ, nên khoảng có số âm thì dùng bàn phím đầy đủ
      inputMode={min < 0 ? undefined : "numeric"}
      min={min}
      max={max}
      value={draft ?? value}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const text = e.target.value;
        const v = Number(text);
        setDraft(text);
        if (text !== "" && Number.isInteger(v) && v >= min && v <= max) onChange(v);
      }}
      onBlur={() => {
        if (draft !== null && draft !== "" && Number.isFinite(Number(draft))) {
          const v = Math.max(min, Math.min(max, Math.round(Number(draft))));
          if (v !== value) onChange(v);
        }
        setDraft(null);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
