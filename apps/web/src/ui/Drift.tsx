import type { ReactNode } from "react";

export function Drift({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`drift on-card ${className}`} data-catch-snow>
      {children}
    </section>
  );
}
