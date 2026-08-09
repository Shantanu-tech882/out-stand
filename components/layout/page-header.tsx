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
        <div>
          <h2 className="text-display text-[32px] md:text-display text-foreground tracking-tight mb-2">
            {title}
          </h2>
          {description && (
            <p className="text-body-lg text-muted-foreground">{description}</p>
          )}
        </div>
        {children && <div className="flex gap-sm">{children}</div>}
      </div>
    </header>
  );
}
