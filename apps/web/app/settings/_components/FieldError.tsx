import type { ReactNode } from "react";

export function FieldError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm font-medium text-pace-semantic-danger">
      {children}
    </p>
  );
}
