import { type ReactNode, useEffect, useRef } from "react";

/** Takes the focus when a panel opens, so that keyboards and screen readers continue there. */
export function PanelHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <h2 ref={heading} tabIndex={-1}>
      {children}
    </h2>
  );
}
