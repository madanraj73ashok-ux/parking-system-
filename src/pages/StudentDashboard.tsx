import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Flag, QrCode, ShieldAlert } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { QRCodeCanvas } from '../components/QRCodeCanvas';
import { useAuth } from '../context/AuthContext';
import { parksmartApi } from '../lib/api';
import { getTodayISO, getTomorrowISO } from '../lib/rules';
import type {
  BlockedDate,
  BookingWithDetails,
  OccupiedReportWithDetails,
  ParkingSettings,
  Slot,
  WarningWithDetails,
} from '../types/parksmart';

export function StudentDashboard() {
  const { user, refreshProfile } = useAuth();
  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  const [slots, setSlots] = useState<Slot[]>([]);
  const [tomorrowBookings, setTomorrowBookings] = useState<BookingWithDetails[]>([]);
  const [myBookings, setMyBookings] = useState<BookingWithDetails[]>([]);
  const [myReports, setMyReports] = useState<OccupiedReportWithDetails[]>([]);
  const [myWarnings, setMyWarnings] = useState<WarningWithDetails[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [settings, setSettings] = useState<ParkingSettings | null>(null);

  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Bike number update state
  const [editingBike, setEditingBike] = useState(false);
  const [bikeInput, setBikeInput] = useState(user?.bike_number ?? '');

  // Report occupied modal state
  const [reportTarget, setReportTarget] = useState<BookingWithDetails | null>(null);
  const [offenderPlate, setOffenderPlate] = useState('');
  const [reportNotes, setReportNotes] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [sList, tmrwBk, userBk, reports, warnings, blocked, cfg] = await Promise.all([
        parksmartApi.getSlots(),
        parksmartApi.getBookingsByDate(tomorrowISO),
        parksmartApi.getAllBookingsForUser(user.id),
        parksmartApi.getReports(user.id),
        parksmartApi.getWarnings(user.id),
        parksmartApi.getBlockedDates(),
        parksmartApi.getSettings(),
      ]);
      setSlots(sList);
      setTomorrowBookings(tmrwBk);
      setMyBookings(userBk);
      setMyReports(reports);
      setMyWarnings(warnings);
      setBlockedDates(blocked);
      setSettings(cfg);
      setBikeInput(user.bike_number ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load parking data.');
    } finally {
      setLoading(false);
    }
  }, [user, tomorrowISO]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user) return null;

  const tomorrowBlocked = blockedDates.find((b) => b.blocked_date === tomorrowISO);
  const myTomorrowBooking = myBookings.find(
    (b) => b.booking_date === tomorrowISO && b.status !== 'released',
  );
  const myTodayBooking = myBookings.find((b) => b.booking_date === todayISO);
  const activePassBooking = myTomorrowBooking ?? myTodayBooking ?? null;

  const takenSlotMap = new Map<number, BookingWithDetails>();
  tomorrowBookings.forEach((b) => {
    if (b.status === 'booked' || b.status === 'arrived') {
      takenSlotMap.set(b.slot_id, b);
    }
  });

  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? null;
  const openCount = slots.filter((s) => !takenSlotMap.has(s.id)).length;

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const created = await parksmartApi.createTomorrowBooking(user, selectedSlot.id);
      setSelectedSlotId(null);
      setSuccess(
        `Reserved ${created.slot_label} for ${created.booking_date}. Show your QR pass at the main gate.`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete booking.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBike = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await parksmartApi.updateUserBikeNumber(user.id, bikeInput);
      await refreshProfile();
      setEditingBike(false);
      setSuccess('Bike registration number updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bike number.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setError(null);
    setBusy(true);
    try {
      await parksmartApi.reportOccupiedSlot({
        booking: reportTarget,
        reportedBy: user.id,
        offenderBikeNumber: offenderPlate,
        notes: reportNotes,
      });
      setReportTarget(null);
      setOffenderPlate('');
      setReportNotes('');
      setSuccess('Occupied bay reported to campus admin for resolution and reassignment.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Student Parking Portal"
      subtitle={`Reserve tomorrow's bay (${tomorrowISO}) · ${settings?.campus_name ?? 'Campus Lot'} · Daily no-show release at ${settings?.no_show_release_time ?? '09:30'}`}
    >
      {/* Feedback Alerts */}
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

      {/* Bike Profile Strip */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-slate-500">Student ID: </span>
            <span className="font-mono font-semibold text-[#0b1d3a]">{user.student_id}</span>
          </div>
          <div>
            <span className="text-slate-500">Registered bike: </span>
            <span className="font-mono font-semibold text-[#0b1d3a]">
              {user.bike_number ?? 'Not set'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Tomorrow’s availability: </span>
            <span className="font-mono font-semibold tabular-nums text-[#007d6d]">
              {openCount} / {slots.length} open
            </span>
          </div>
        </div>

        {!editingBike ? (
          <button
            type="button"
            onClick={() => setEditingBike(true)}
            className="text-xs font-semibold text-[#0b1d3a] underline underline-offset-4 hover:text-[#007d6d]"
          >
            Update bike plate
          </button>
        ) : (
          <form onSubmit={handleSaveBike} className="flex flex-wrap items-center gap-2">
            <label htmlFor="bikeEdit" className="sr-only">
              Bike registration number
            </label>
            <input
              id="bikeEdit"
              type="text"
              value={bikeInput}
              onChange={(e) => setBikeInput(e.target.value)}
              placeholder="TN-09-BK-1042"
              className="h-9 rounded-lg border border-slate-300 px-3 font-mono text-xs uppercase text-[#0b1d3a]"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 rounded-lg bg-[#0b1d3a] px-3 text-xs font-semibold text-white"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingBike(false)}
              className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </form>
        )}
      </div>

      {/* Main 12-col Grid: Slot Grid (left 7) + My Booking & QR Pass (right 5) */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Visual Numbered Slot Grid */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#0b1d3a]">
                Tomorrow’s Slot Grid ({tomorrowISO})
              </h2>
              <p className="text-xs text-slate-500">
                Bikes only · Pick any open bay · One booking per student per day
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span>Available</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">Booked</span>
              <span className="text-slate-300">·</span>
              <span className="font-semibold text-[#007d6d]">Selected / Yours</span>
            </div>
          </div>

          {tomorrowBlocked ? (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <div className="font-bold">Parking closed on {tomorrowISO}</div>
              <p className="mt-1">{tomorrowBlocked.reason}</p>
            </div>
          ) : loading ? (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 12 }).map((_, idx) => (
                <div key={idx} className="h-20 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : (
            <>
              <div
                className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5"
                data-testid="student-slot-grid"
              >
                {slots.map((slot) => {
                  const existingBooking = takenSlotMap.get(slot.id);
                  const isMine = existingBooking?.user_id === user.id;
                  const isBookedByOther = Boolean(existingBooking && !isMine);
                  const isSelected = selectedSlotId === slot.id;
                  const disabled = isBookedByOther || Boolean(myTomorrowBooking);

                  let styles =
                    'border-slate-200 bg-[#f8fafc] text-[#0b1d3a] hover:border-[#00bfa6] hover:bg-teal-50/40';
                  let statusText = 'Available';

                  if (isMine) {
                    styles = 'border-[#007d6d] bg-[#00bfa6] text-[#0b1d3a]';
                    statusText = 'Your bay';
                  } else if (isSelected) {
                    styles = 'border-[#0b1d3a] bg-[#0b1d3a] text-white';
                    statusText = 'Selected';
                  } else if (isBookedByOther) {
                    styles = 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed';
                    statusText = 'Booked';
                  }

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={disabled && !isMine}
                      onClick={() => {
                        if (!disabled) setSelectedSlotId(slot.id);
                      }}
                      aria-label={`Slot ${slot.label}, ${slot.zone}, ${statusText}`}
                      aria-pressed={isSelected || isMine}
                      className={`flex min-h-[76px] flex-col items-start justify-between rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00bfa6] ${styles}`}
                    >
                      <span className="font-mono text-base font-bold tabular-nums">
                        {slot.label}
                      </span>
                      <div className="w-full">
                        <div className="text-[11px] font-semibold">{statusText}</div>
                        <div className="truncate text-[10px] opacity-75">{slot.zone}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Confirmation Bar when a free bay is selected */}
              {selectedSlot && !myTomorrowBooking && (
                <div className="mt-6 rounded-xl border border-[#0b1d3a] bg-[#f4f7fb] p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="text-sm font-bold text-[#0b1d3a]">
                        Confirm reservation for {selectedSlot.label} ({selectedSlot.zone})
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Date: <span className="font-mono font-semibold">{tomorrowISO}</span> · Bike:{' '}
                        <span className="font-mono font-semibold">{user.bike_number}</span> · Final
                        booking (no cancellation allowed).
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSlotId(null)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirmBooking()}
                        className="h-10 rounded-lg bg-[#00bfa6] px-5 text-xs font-bold text-[#0b1d3a] hover:bg-[#00a38d] disabled:opacity-50"
                      >
                        {busy ? 'Booking...' : `Reserve ${selectedSlot.label}`}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Right Column: My Booking & QR Gate Pass + Reports + Warnings */}
        <aside className="space-y-6 lg:col-span-5">
          {/* Active QR Booking Pass */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#007d6d]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0b1d3a]">My Booking & QR Pass</h2>
              </div>
              {activePassBooking && (
                <span className="font-mono text-xs font-semibold uppercase text-[#007d6d]">
                  {activePassBooking.status.replace('_', ' ')}
                </span>
              )}
            </div>

            {activePassBooking ? (
              <div className="mt-5">
                <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-[#f8fafc] p-5">
                  <QRCodeCanvas
                    value={activePassBooking.qr_token}
                    size={184}
                    label={`QR gate pass for slot ${activePassBooking.slot_label}`}
                  />
                  <div className="mt-4 text-center">
                    <div className="font-mono text-2xl font-extrabold text-[#0b1d3a]">
                      {activePassBooking.slot_label}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-600">
                      {activePassBooking.slot_zone} · {activePassBooking.booking_date}
                    </div>
                    <div className="mt-2 font-mono text-xs text-slate-500">
                      Plate: {activePassBooking.bike_number}
                    </div>
                  </div>
                </div>

                <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-slate-500">QR Token</dt>
                    <dd className="break-all text-right font-mono text-[#0b1d3a]">
                      {activePassBooking.qr_token}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Cancellation policy</dt>
                    <dd className="font-semibold text-slate-700">No cancellation allowed</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">No-show release cutoff</dt>
                    <dd className="font-mono font-semibold text-slate-700">
                      {settings?.no_show_release_time ?? '09:30'}
                    </dd>
                  </div>
                </dl>

                {/* Report Occupied Button */}
                {(activePassBooking.status === 'booked' ||
                  activePassBooking.status === 'arrived') && (
                  <div className="mt-5 border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => setReportTarget(activePassBooking)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                    >
                      <Flag className="h-4 w-4" aria-hidden="true" />
                      <span>Report occupied slot</span>
                    </button>
                    <p className="mt-1.5 text-center text-xs text-slate-500">
                      Another bike in {activePassBooking.slot_label}? Report so admin can reassign you.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-dashed border-slate-300 bg-[#f8fafc] p-6 text-center">
                <Clock className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                <div className="mt-2 text-sm font-semibold text-[#0b1d3a]">
                  No active booking yet
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Select an available numbered bay on the left to reserve your spot for tomorrow ({tomorrowISO}).
                </p>
              </div>
            )}
          </section>

          {/* My Reports Status */}
          {myReports.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-[#0b1d3a]">My occupied-slot reports</h2>
              <ul className="mt-3 divide-y divide-slate-200 text-sm">
                {myReports.map((rep) => (
                  <li key={rep.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#0b1d3a]">
                        Bay {rep.slot_label} · {rep.booking_date}
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold uppercase ${
                          rep.status === 'resolved' ? 'text-[#007d6d]' : 'text-amber-700'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{rep.notes}</p>
                    {rep.reassigned_slot_label && (
                      <p className="mt-1 text-xs font-semibold text-[#007d6d]">
                        Reassigned to Bay {rep.reassigned_slot_label}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* No-Show Warnings */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0b1d3a]">Warnings & standing</h2>
            </div>
            {myWarnings.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                Good standing. Zero no-show warnings on your account.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200 text-xs">
                {myWarnings.map((w) => (
                  <li key={w.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-amber-800">
                        {w.warning_date}
                      </span>
                      <span className="font-semibold uppercase text-slate-700">
                        {w.penalty_status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{w.reason}</p>
                    {w.penalty_note && (
                      <p className="mt-1 font-medium text-[#0b1d3a]">Admin note: {w.penalty_note}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {/* Report Occupied Modal */}
      {reportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h3 id="report-dialog-title" className="text-lg font-bold text-[#0b1d3a]">
              Report occupied bay ({reportTarget.slot_label})
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Submit the unauthorized bike’s registration plate if visible. Admin will reassign you to an open bay and handle enforcement.
            </p>

            <form onSubmit={handleSubmitReport} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="offenderPlate"
                  className="block text-sm font-semibold text-[#0b1d3a]"
                >
                  Offender bike plate (optional)
                </label>
                <input
                  id="offenderPlate"
                  type="text"
                  placeholder="TN-09-XX-1234"
                  value={offenderPlate}
                  onChange={(e) => setOffenderPlate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm uppercase text-[#0b1d3a]"
                />
              </div>

              <div>
                <label
                  htmlFor="reportNotes"
                  className="block text-sm font-semibold text-[#0b1d3a]"
                >
                  Details
                </label>
                <textarea
                  id="reportNotes"
                  rows={3}
                  required
                  placeholder="Describe the bike occupying your reserved bay..."
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-[#0b1d3a]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 rounded-lg bg-[#0b1d3a] px-5 text-sm font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                >
                  {busy ? 'Submitting...' : 'Submit report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
