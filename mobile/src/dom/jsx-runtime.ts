import { Fragment, jsx as rJsx, jsxs as rJsxs } from "react/jsx-runtime";
import { hosts } from "./registry";
import "./hosts";

/** JSX của ứng dụng: thẻ HTML viết thường được vẽ bằng thành phần React Native tương ứng. */
type Any = Parameters<typeof rJsx>[0];
const pick = (type: Any): Any => {
  if (typeof type !== "string") return type;
  const h = hosts[type];
  if (!h) throw new Error(`Chưa hỗ trợ thẻ <${type}> trong ứng dụng`);
  return h as Any;
};
export const jsx: typeof rJsx = (type, props, key) => rJsx(pick(type), props, key);
export const jsxs: typeof rJsxs = (type, props, key) => rJsxs(pick(type), props, key);
export const jsxDEV = (type: Any, props: unknown, key?: string, isStatic?: boolean) => (isStatic ? jsxs : jsx)(type, props, key);
export { Fragment };
