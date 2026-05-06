import { type ReactNode } from 'react';
import { cn } from './ui/utils';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, icon, action }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-4">
        {icon && (
          <div
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-xl',
              'bg-primary/10 text-primary shadow-sm ring-1 ring-border/60 transition-transform duration-200 hover:scale-[1.02]',
            )}
          >
            <span className="flex [&_svg]:size-5">{icon}</span>
          </div>
        )}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
