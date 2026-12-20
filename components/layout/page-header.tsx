import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  children,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("mb-xl", className)}>
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-md">
        <div className="min-w-0">
          <h2 className="text-[26px] sm:text-[32px] leading-tight md:text-display text-foreground tracking-tight mb-2 break-words">
            {title}
          </h2>
          {description && (
            <p className="text-body-sm sm:text-body-lg text-muted-foreground">{description}</p>
          )}
        </div>
        {children && <div className="flex flex-wrap gap-sm shrink-0">{children}</div>}
      </div>
    </header>
  );
}
