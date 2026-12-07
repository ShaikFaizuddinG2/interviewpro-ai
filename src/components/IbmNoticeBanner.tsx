import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { IbmStatus } from '../types';

interface IbmNoticeBannerProps {
  status: IbmStatus | null;
}

export function IbmNoticeBanner({ status }: IbmNoticeBannerProps) {
  if (!status || status.configured) return null;

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-950/25 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div>
          <p className="text-sm font-semibold text-amber-200">
            IBM watsonx.ai Credentials Required for AI Generation
          </p>
          <p className="mt-0.5 text-xs text-amber-200/80">
            Missing environment variables: {status.missing_fields.join(', ')}. Database features
            work normally; add credentials in <code className="font-mono">backend/.env</code> to
            enable AI generation.
          </p>
        </div>
      </div>
      <Link
        to="/settings"
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25"
      >
        Check Connection
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
