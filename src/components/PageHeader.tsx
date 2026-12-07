import type { ReactNode } from 'react';

interface PageHeaderProps {
  section?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ section, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {section && (
          <p className="mb-1.5 text-xs font-medium tracking-wide text-violet-400">
            {section}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>
      )}
    </div>
  );
}
