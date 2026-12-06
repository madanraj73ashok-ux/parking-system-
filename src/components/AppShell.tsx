import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bike, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const roleLabel =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'guard'
        ? 'Gate Security'
        : 'Student';

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#0b1d3a]">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0b1d3a] whitespace-nowrap"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0b1d3a] text-[#00bfa6]">
              <Bike className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Parksmart</span>
          </Link>

          <nav aria-label="Workspace navigation" className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link to="/" className="whitespace-nowrap shrink-0 hover:text-[#0b1d3a]">
              3D Tour
            </Link>
            {user?.role === 'student' && (
              <Link to="/student" className="whitespace-nowrap shrink-0 font-semibold text-[#0b1d3a]">
                Slot Grid & Pass
              </Link>
            )}
            {user?.role === 'guard' && (
              <Link to="/guard" className="whitespace-nowrap shrink-0 font-semibold text-[#0b1d3a]">
                Gate Verification
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin" className="whitespace-nowrap shrink-0 font-semibold text-[#0b1d3a]">
                Admin Operations
              </Link>
            )}
            <Link to="/login" className="whitespace-nowrap shrink-0 hover:text-[#0b1d3a]">
              Switch account
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-4">
            {user && (
              <div className="hidden text-right text-xs sm:block">
                <div className="font-semibold text-[#0b1d3a]">{user.full_name}</div>
                <div className="font-mono text-slate-500">
                  {user.student_id} · {roleLabel}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[#0b1d3a] whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00bfa6]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="mb-8 border-b border-slate-200 pb-5">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0b1d3a] sm:text-3xl">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
