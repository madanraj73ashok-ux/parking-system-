import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Search,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { parksmartApi } from '../lib/api';
import { getTodayISO, getTomorrowISO } from '../lib/rules';
import type { BookingWithDetails } from '../types/parksmart';

type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
};

export function GuardDashboard() {
  const { user } = useAuth();
  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [bookings, setBookings] = useState<BookingWithDetails[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'booked' | 'arrived' | 'no_show'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Camera QR Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const list = await parksmartApi.getBookingsByDate(selectedDate);
      setBookings(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCameraScanner = async () => {
    setCameraNote(null);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNote('Camera API unavailable in this browser. Paste a QR token or search by bike number below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });

      const DetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      if (DetectorCtor) {
        const detector = new DetectorCtor({ formats: ['qr_code'] });
        scanTimerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              setSearchQuery(codes[0].rawValue);
              setSuccess(`Scanned QR pass: ${codes[0].rawValue}`);
              stopCamera();
            }
          } catch {
            // Ignore transient frame decode errors
          }
        }, 350);
      } else {
        setCameraNote(
          'Live camera preview active. Automatic QR decoding requires Chromium BarcodeDetector; you can also paste the QR token or type the bike plate below.',
        );
      }
    } catch {
      setCameraNote(
        'Camera permission denied or no camera detected. Use the QR token input or bike number search below.',
      );
      stopCamera();
    }
  };

  const handleMarkArrived = async (booking: BookingWithDetails) => {
    if (!user) return;
    setError(null);
    setSuccess(null);
    setBusyId(booking.id);
    try {
      const updated = await parksmartApi.markBookingArrived(booking.id, user.id);
      setSuccess(
        `Verified arrival: ${updated.student_name} (${updated.bike_number}) cleared for bay ${updated.slot_label}.`,
      );
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark arrived.');
    } finally {
      setBusyId(null);
    }
  };

  const normalizedQ = searchQuery.trim().toUpperCase();
  const filteredBookings = bookings.filter((b) => {
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    if (!matchesStatus) return false;
    if (!normalizedQ) return true;
    return (
      b.qr_token.toUpperCase().includes(normalizedQ) ||
      b.bike_number.toUpperCase().includes(normalizedQ) ||
      b.student_id_code.toUpperCase().includes(normalizedQ) ||
      b.student_name.toUpperCase().includes(normalizedQ) ||
      b.slot_label.toUpperCase().includes(normalizedQ)
    );
  });

  const exactMatch =
    normalizedQ.length >= 4 && filteredBookings.length === 1 ? filteredBookings[0] : null;

  const arrivedCount = bookings.filter((b) => b.status === 'arrived').length;
  const pendingCount = bookings.filter((b) => b.status === 'booked').length;
  const noShowCount = bookings.filter((b) => b.status === 'no_show').length;

  return (
    <AppShell
      title="Gate Verification Desk"
      subtitle="Scan student QR pass or search by bike number to verify and mark arrivals"
    >
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pending gate arrival</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#0b1d3a]">
            {pendingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Marked arrived</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#007d6d]">
            {arrivedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Auto-released no-shows</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-amber-700">
            {noShowCount}
          </div>
        </div>
      </div>

      {/* Scanner & Search Panel */}
      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#007d6d]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0b1d3a]">QR Scan & Bike Number Lookup</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO)}
                className={`h-8 rounded-md px-3 transition-colors ${
                  selectedDate === todayISO ? 'bg-white text-[#0b1d3a] shadow-xs' : 'text-slate-600'
                }`}
              >
                Today ({todayISO})
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(tomorrowISO)}
                className={`h-8 rounded-md px-3 transition-colors ${
                  selectedDate === tomorrowISO
                    ? 'bg-white text-[#0b1d3a] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Tomorrow ({tomorrowISO})
              </button>
            </div>

            {!cameraActive ? (
              <button
                type="button"
                onClick={() => void startCameraScanner()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0b1d3a] px-4 text-xs font-semibold text-white hover:bg-[#132b52]"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Open QR camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-[#0b1d3a] hover:bg-slate-50"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                <span>Stop camera</span>
              </button>
            )}
          </div>
        </div>

        {cameraActive && (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
            <video
              ref={videoRef}
              muted
              playsInline
              className="mx-auto max-h-64 w-full object-cover"
            />
          </div>
        )}

        {cameraNote && (
          <p className="mt-3 text-xs text-slate-600">{cameraNote}</p>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="guardSearch" className="sr-only">
              Scan QR token or search bike number
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="guardSearch"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Scan QR pass code, bike plate (e.g. KA-01-MN-8821), student ID, or bay..."
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 font-mono text-sm text-[#0b1d3a] placeholder:font-sans placeholder:text-slate-400 focus:border-[#00bfa6] focus:outline-none"
            />
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>

        {/* Highlighted Single Match Card for instant gate check-in */}
        {exactMatch && (
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-[#00bfa6] bg-teal-50/50 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="font-mono text-xs font-semibold uppercase text-[#007d6d]">
                Verified Booking Match · Bay {exactMatch.slot_label} ({exactMatch.slot_zone})
              </div>
              <div className="mt-1 text-lg font-bold text-[#0b1d3a]">
                {exactMatch.student_name}{' '}
                <span className="font-mono text-sm font-normal text-slate-600">
                  ({exactMatch.student_id_code})
                </span>
              </div>
              <div className="mt-0.5 font-mono text-sm text-slate-700">
                Bike: {exactMatch.bike_number} · Status: {exactMatch.status.toUpperCase()}
              </div>
            </div>

            {exactMatch.status === 'booked' ? (
              <button
                type="button"
                disabled={busyId === exactMatch.id}
                onClick={() => void handleMarkArrived(exactMatch)}
                className="h-11 shrink-0 rounded-lg bg-[#00bfa6] px-6 text-sm font-bold text-[#0b1d3a] hover:bg-[#00a38d] disabled:opacity-50"
              >
                {busyId === exactMatch.id ? 'Updating...' : 'Mark arrived'}
              </button>
            ) : (
              <span className="font-mono text-sm font-semibold text-[#007d6d]">
                {exactMatch.status === 'arrived' ? 'Already checked in' : 'Released / No-show'}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Daily Arrivals Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <h2 className="text-lg font-bold text-[#0b1d3a]">
            Gate Roster ({selectedDate})
          </h2>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            {(['all', 'booked', 'arrived', 'no_show'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`h-8 rounded-md px-3 capitalize transition-colors ${
                  statusFilter === st ? 'bg-white text-[#0b1d3a] shadow-xs' : 'text-slate-600'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No bookings match your filter for {selectedDate}.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Bay</th>
                  <th className="py-3 pr-4">Student</th>
                  <th className="py-3 pr-4">Bike plate</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Arrival time</th>
                  <th className="py-3 text-right">Gate action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 font-mono font-bold tabular-nums text-[#0b1d3a]">
                      {bk.slot_label}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#0b1d3a]">{bk.student_name}</div>
                      <div className="font-mono text-xs text-slate-500">{bk.student_id_code}</div>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-slate-700">
                      {bk.bike_number}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`font-mono text-xs font-semibold uppercase ${
                          bk.status === 'arrived'
                            ? 'text-[#007d6d]'
                            : bk.status === 'no_show'
                              ? 'text-red-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {bk.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs tabular-nums text-slate-500">
                      {bk.arrived_at
                        ? new Date(bk.arrived_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="py-3.5 text-right">
                      {bk.status === 'booked' ? (
                        <button
                          type="button"
                          disabled={busyId === bk.id}
                          onClick={() => void handleMarkArrived(bk)}
                          aria-label={`Mark ${bk.student_name} arrived in bay ${bk.slot_label}`}
                          className="h-9 rounded-lg bg-[#0b1d3a] px-3.5 text-xs font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                        >
                          {busyId === bk.id ? 'Saving...' : 'Mark arrived'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {bk.status === 'arrived' ? 'Verified' : 'Closed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
