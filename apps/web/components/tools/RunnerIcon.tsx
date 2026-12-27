import type { SVGProps } from "react";

export function RunnerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="14.5" cy="4.5" r="2.25" fill="currentColor" />
      <path
        d="m12.8 8.2-2.9 3.1 3.2 2.1 2.4 3.5m-2.7-8.7 3.2 2.4 3.1-.8M13.1 13.4l-3.5 5.1m5.9-1.6 2.2 2.6M9.9 11.3 6.2 9.7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
