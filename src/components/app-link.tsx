import type { ComponentProps } from "react";

export function AppLink(props: ComponentProps<"a">) {
  // Document navigations work with the same cached page shells online and offline.
  return <a {...props} />;
}
