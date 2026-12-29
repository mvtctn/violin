import type { AnchorHTMLAttributes, ReactNode, Ref } from "react";
import { Host, type Props } from "../../dom/core";
import { go } from "../../lib/nav";
type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname: string }; prefetch?: boolean | null; replace?: boolean; scroll?: boolean; ref?: Ref<HTMLAnchorElement>; children?: ReactNode };
export default function Link({ href, prefetch, replace, scroll, ...rest }: LinkProps) {
  void prefetch;
  void scroll;
  const to = typeof href === "string" ? href : href.pathname;
  return (
    <Host
      tag="a"
      p={rest as Props}
      press={(e) => {
        (rest.onClick as ((e: unknown) => void) | undefined)?.(e);
        if (!e.defaultPrevented) go(to, replace ? "replace" : "push");
      }}
    />
  );
}
Link.tag = "a";
