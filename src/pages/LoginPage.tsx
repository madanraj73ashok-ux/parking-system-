import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bike, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resetMockDb } from '../lib/mockDb';

const DEMO_ACCOUNTS = [
  { role: 'Student', id: 'STU-2026-001', pass: 'student123', note: 'Aarav Mehta · TN-09-BK-1042' },
  { role: 'Guard', id: 'GRD-001', pass: 'guard123', note: 'Suresh Kumar · Main Gate' },
  { role: 'Admin', id: 'ADM-001', pass: 'admin123', note: 'Dr. Kavitha Raman · Operations' },
];

export function LoginPage() {
  const { signIn, registerStudent, isMockMode } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [bikeNumber, setBikeNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const routeByRole = (role: string) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'guard') navigate('/guard');
    else navigate('/student');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const profile = await signIn(studentId, password);
        routeByRole(profile.role);
      } else {
        const profile = await registerStudent({
          studentId,
          fullName,
          department,
          bikeNumber,
          password,
        });
        routeByRole(profile.role);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (id: string, pass: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const profile = await signIn(id, pass);
      routeByRole(profile.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetDemo = () => {
    resetMockDb();
    setNotice('Demo database reset to default 20 slots, 5 students, 1 guard, and 1 admin.');
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#0b1d3a]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0b1d3a]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0b1d3a] text-[#00bfa6]">
              <Bike className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Parksmart</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1d3a]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to 3D tour</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:items-start">
        {/* Login / Register Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-7 sm:p-8 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0b1d3a]">
              {mode === 'login' ? 'Sign in to Parksmart' : 'Register student account'}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Use your college Student ID, Guard ID, or Admin ID and password.'
              : 'Create your student profile and link your two-wheeler registration plate.'}
          </p>

          {/* Segmented Mode Control */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`h-10 rounded-md text-sm font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#0b1d3a] shadow-xs'
                  : 'text-slate-600 hover:text-[#0b1d3a]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`h-10 rounded-md text-sm font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#0b1d3a] shadow-xs'
                  : 'text-slate-600 hover:text-[#0b1d3a]'
              }`}
            >
              New student
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="studentId" className="block text-sm font-semibold text-[#0b1d3a]">
                {mode === 'login' ? 'Student / Staff ID' : 'Student ID'}
              </label>
              <input
                id="studentId"
                type="text"
                autoComplete="username"
                placeholder="STU-2026-001"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-[#0b1d3a] placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="fullName" className="block text-sm font-semibold text-[#0b1d3a]">
                    Full name
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    placeholder="Meera Krishnan"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#0b1d3a] placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bikeNumber" className="block text-sm font-semibold text-[#0b1d3a]">
                      Bike registration plate
                    </label>
                    <input
                      id="bikeNumber"
                      type="text"
                      placeholder="TN-09-BK-2048"
                      value={bikeNumber}
                      onChange={(e) => setBikeNumber(e.target.value)}
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-[#0b1d3a] placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="department" className="block text-sm font-semibold text-[#0b1d3a]">
                      Department
                    </label>
                    <input
                      id="department"
                      type="text"
                      placeholder="Computer Science"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#0b1d3a] placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-[#0b1d3a]">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#0b1d3a] placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-11 w-full rounded-lg bg-[#0b1d3a] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#132b52] disabled:opacity-50"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account & continue'}
            </button>
          </form>
        </section>

        {/* Demo Accounts & Campus Policy Column */}
        <aside className="space-y-6 lg:col-span-5">
          {isMockMode && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0b1d3a]">Demo accounts</h2>
                <span className="font-mono text-xs text-[#007d6d]">Local demo mode</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Sign in directly as a Student, Gate Guard, or Administrator to explore all workflows without a Supabase backend.
              </p>

              <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
                {DEMO_ACCOUNTS.map((acc) => (
                  <div key={acc.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0b1d3a]">
                        {acc.role} · <span className="font-mono">{acc.id}</span>
                      </div>
                      <div className="truncate text-xs text-slate-500">{acc.note}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-400">
                        Pass: {acc.pass}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleQuickLogin(acc.id, acc.pass)}
                      className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0b1d3a] whitespace-nowrap hover:bg-slate-50"
                    >
                      Enter as {acc.role}
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleResetDemo}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1d3a]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset demo data</span>
              </button>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0b1d3a]">Booking reminders</h2>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>Reservations open strictly for the next calendar day.</li>
              <li>Each student may hold one numbered bike slot per day.</li>
              <li>All bookings are final—cancellations are disabled.</li>
              <li>Unclaimed slots auto-release at the admin daily cutoff with a no-show warning.</li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
