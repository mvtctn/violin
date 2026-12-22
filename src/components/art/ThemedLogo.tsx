"use client";
import { useTheme } from "@/lib/theme-client";
import { ViolitLockup, ViolitMark } from "./ViolitLogo";

export function ThemedViolitLockup({
  variant = "header",
  className = "h-9 w-auto",
}: {
  variant?: "header" | "horizontal" | "stacked";
  className?: string;
}) {
  const { theme } = useTheme();
  return <ViolitLockup variant={variant} onLight={theme === "light"} className={className} />;
}

export function ThemedViolitMark({ className = "h-9 w-9" }: { className?: string }) {
  const { theme } = useTheme();
  return <ViolitMark tone={theme === "light" ? "light" : "dark"} className={className} />;
}
