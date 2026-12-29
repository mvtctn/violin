import { useContext, type ReactNode } from "react";
import { Text } from "react-native";
import { useLight } from "~/dom/theme";
import { palette } from "~/dom/tw";
import { TitleCtx } from "~/ui/title-ctx";

/** Tiêu đề trong trang: đúng bằng tên trên thanh đầu trang, một dòng, cùng một cỡ ở mọi màn hình. */
export function PageTitle({ children }: { children: ReactNode; as?: string; className?: string }) {
  const title = useContext(TitleCtx);
  const c = palette(useLight());
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ color: c.cream, fontSize: 24, lineHeight: 32, flexShrink: 1, fontFamily: "BeVietnamPro_700Bold" }}>
      {title ?? children}
    </Text>
  );
}
