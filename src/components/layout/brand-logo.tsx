import { cn } from "@/lib/utils";

interface BrandLogoProps {
  collapsed?: boolean;
  className?: string;
}

export function BrandLogo({ collapsed = false, className }: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="14" width="6" height="12" rx="1.5" fill="#4795B3" />
        <rect x="11" y="9" width="6" height="17" rx="1.5" fill="#0E5A75" />
        <rect x="20" y="3" width="6" height="23" rx="1.5" fill="#083346" />
      </svg>
      {!collapsed ? (
        <span className="text-[19px] font-semibold tracking-tight text-ink-primary">
          FiscalDesk
        </span>
      ) : null}
    </div>
  );
}
