import Image from "next/image";

type BrandLogoProps = {
  /** Text size classes; the mark scales with the font size. */
  className?: string;
  priority?: boolean;
  unoptimized?: boolean;
};

/**
 * Web logo lockup: the transparent green mark plus the wordmark as text, so it
 * sits on any page background. The opaque `logo-horizontal-v2.png` stays for
 * transactional emails only.
 */
export function BrandLogo({ className = "text-xl sm:text-2xl", priority, unoptimized }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold leading-none tracking-tight text-brand ${className}`}>
      <Image
        src="/branding/pace-yourself-logo-mark-green-tight.png"
        alt=""
        aria-hidden="true"
        width={307}
        height={318}
        priority={priority}
        unoptimized={unoptimized}
        className="h-[1.55em] w-auto"
      />
      <span>Pace Yourself</span>
    </span>
  );
}
