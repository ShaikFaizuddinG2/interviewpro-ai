import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  FileSearch,
  GraduationCap,
  History,
  LayoutDashboard,
  Library,
  Menu,
  Mic,
  Settings,
  X,
} from 'lucide-react';

interface NavSection {
  heading: string;
  items: Array<{
    label: string;
    to: string;
    icon: typeof LayoutDashboard;
  }>;
}

const NAV_SECTIONS: NavSection[] = [
  {
    heading: 'MAIN',
    items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }],
  },
  {
    heading: 'LEARN',
    items: [
      { label: 'Training', to: '/training', icon: GraduationCap },
      { label: 'Question Bank', to: '/question-bank', icon: Library },
    ],
  },
  {
    heading: 'PRACTICE',
    items: [
      { label: 'Practice Interview', to: '/practice-interview', icon: Mic },
      { label: 'Resume Analyzer', to: '/resume-analyzer', icon: FileSearch },
    ],
  },
  {
    heading: 'MY PROGRESS',
    items: [
      { label: 'Performance', to: '/performance', icon: BarChart3 },
      { label: 'Interview History', to: '/history', icon: History },
    ],
  },
  {
    heading: 'OTHER',
    items: [{ label: 'Settings', to: '/settings', icon: Settings }],
  },
];

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1222] border-r border-slate-800/80">
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <NavLink
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
            <BookOpen className="h-4 w-4" />
          </span>
          <span>InterviewPro AI</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.heading}>
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-500">
              {section.heading}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-violet-600/15 text-violet-300 border border-violet-500/30'
                        : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-violet-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 lg:flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main content */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-800/80 bg-[#080D1A]/95 px-4 backdrop-blur-sm lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-base font-bold text-slate-50">
            InterviewPro AI
          </span>
          <div className="w-10" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
