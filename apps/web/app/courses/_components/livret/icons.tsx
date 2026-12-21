import type { ReactNode } from "react";

/** Line icons of the web Livret (same pictograms as the app tabs and sections). */
const Icon = ({ children, className = "h-5 w-5" }: { children: ReactNode; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
    {children}
  </svg>
);

type IconProps = { className?: string };

export const GearIcon = (props: IconProps) => (
  <Icon {...props}><path d="M8 8V6a4 4 0 0 1 8 0v2" /><rect x="5" y="8" width="14" height="13" rx="2.5" /><path d="m9.5 14.5 2 2 3.5-4" /></Icon>
);
export const BibIcon = (props: IconProps) => (
  <Icon {...props}><path d="M4 9a2 2 0 0 0 0 4v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-4V6a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v3Z" /><path d="M9 5v14" strokeDasharray="2 2" /></Icon>
);
export const CourseIcon = (props: IconProps) => (
  <Icon {...props}><path d="m3 6.5 6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5V6.5Z" /><path d="M9 4v13.5M15 6.5V20" /></Icon>
);
export const AccessIcon = (props: IconProps) => (
  <Icon {...props}><path d="m4 11 16-7-7 16-2-7-7-2Z" /></Icon>
);
export const ServicesIcon = (props: IconProps) => (
  <Icon {...props}><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></Icon>
);
export const PinIcon = (props: IconProps) => (
  <Icon {...props}><path d="M12 21s-7-7.6-7-12.3A7 7 0 0 1 19 8.7C19 13.4 12 21 12 21Z" /><circle cx="12" cy="8.7" r="2.4" /></Icon>
);
export const ClockIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Icon>
);
export const CalendarIcon = (props: IconProps) => (
  <Icon {...props}><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 10h16M8.5 3v4M15.5 3v4" /></Icon>
);
export const DocumentIcon = (props: IconProps) => (
  <Icon {...props}><path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></Icon>
);
export const CheckIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></Icon>
);
export const InfoIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5" /><circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" /></Icon>
);
export const AlertIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5" /><circle cx="12" cy="16" r="0.9" fill="currentColor" stroke="none" /></Icon>
);
export const MegaphoneIcon = (props: IconProps) => (
  <Icon {...props}><path d="M4 10v4a1 1 0 0 0 1 1h2l8 4V5L7 9H5a1 1 0 0 0-1 1Z" /><path d="M18.5 9.5a4 4 0 0 1 0 5M8 15l1 4.5" /></Icon>
);
export const SnowIcon = (props: IconProps) => (
  <Icon {...props}><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" /></Icon>
);
export const HeatIcon = (props: IconProps) => (
  <Icon {...props}><path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0Z" /><path d="M12 9v7" /></Icon>
);
export const PhoneIcon = (props: IconProps) => (
  <Icon {...props}><path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z" /></Icon>
);
export const GlobeIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.3 3.8 5.2 3.8 8.5s-1.3 6.2-3.8 8.5c-2.5-2.3-3.8-5.2-3.8-8.5s1.3-6.2 3.8-8.5Z" /></Icon>
);
export const InstagramIcon = (props: IconProps) => (
  <Icon {...props}><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.7" cy="7.3" r="0.9" fill="currentColor" stroke="none" /></Icon>
);
export const FacebookIcon = (props: IconProps) => (
  <Icon {...props}><path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.5L17 11h-3V9a.5.5 0 0 1 .5-.5Z" /></Icon>
);
export const CarIcon = (props: IconProps) => (
  <Icon {...props}><path d="M5 16V12l1.8-4.5A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.5L19 12v4" /><path d="M4 12h16v5H4z" /><circle cx="7.5" cy="17" r="1.5" /><circle cx="16.5" cy="17" r="1.5" /></Icon>
);
export const BusIcon = (props: IconProps) => (
  <Icon {...props}><rect x="5" y="4" width="14" height="14" rx="2.5" /><path d="M5 12h14M8 21v-3M16 21v-3" /><circle cx="8.5" cy="15" r="0.9" fill="currentColor" stroke="none" /><circle cx="15.5" cy="15" r="0.9" fill="currentColor" stroke="none" /></Icon>
);
export const PeopleIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="9" cy="8.5" r="3" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0M15.5 6.5a3 3 0 0 1 0 6M20.5 20a5 5 0 0 0-4-4.9" /></Icon>
);
export const ExternalIcon = (props: IconProps) => (
  <Icon {...props}><path d="M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4M14 4h6v6M20 4 11 13" /></Icon>
);
export const DownloadIcon = (props: IconProps) => (
  <Icon {...props}><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 19h14" /></Icon>
);
export const StopwatchIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6" /></Icon>
);
export const ServiceCategoryIcon = ({ category, className }: { category: "restaurant" | "accommodation" | "recovery" | "other"; className?: string }) =>
  category === "restaurant" ? (
    <Icon className={className}><path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M16 3c-1.7 1.5-2.5 3.5-2.5 6s.8 3.5 2.5 4v8" /></Icon>
  ) : category === "accommodation" ? (
    <Icon className={className}><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="1.8" /></Icon>
  ) : category === "recovery" ? (
    <Icon className={className}><path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20Z" /></Icon>
  ) : (
    <InfoIcon className={className} />
  );
