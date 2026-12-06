import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Play,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { parksmartApi } from '../lib/api';
import { getTodayISO, getTomorrowISO } from '../lib/rules';
import type {
  BlockedDate,
  BookingWithDetails,
  OccupiedReportWithDetails,
  ParkingSettings,
  ReportResolutionAction,
  Slot,
  WarningPenaltyStatus,
  WarningWithDetails,
} from '../types/parksmart';

type AdminTab = 'reports' | 'settings' | 'warnings' | 'blocked';

export function AdminDashboard() {
  const { user } = useAuth();
  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  const [tab, setTab] = useState<AdminTab>('reports');
  const [settings, setSettings] = useState<ParkingSettings | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [todayBookings, setTodayBookings] = useState<BookingWithDetails[]>([]);
  const [tomorrowBookings, setTomorrowBookings] = useState<BookingWithDetails[]>([]);
  const [reports, setReports] = useState<OccupiedReportWithDetails[]>([]);
  const [warnings, setWarnings] = useState<WarningWithDetails[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [freeSlotsByDate, setFreeSlotsByDate] = useState<Record<string, Slot[]>>({});

  // Form states
  const [totalSlotsInput, setTotalSlotsInput] = useState('20');
  const [releaseTimeInput, setReleaseTimeInput] = useState('09:30');
  const [campusNameInput, setCampusNameInput] = useState('');
  const [blockDateInput, setBlockDateInput] = useState(tomorrowISO);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  // Per-report resolution selections
  const [resActionMap, setResActionMap] = useState<Record<string, ReportResolutionAction>>({});
  const [resFineMap, setResFineMap] = useState<Record<string, string>>({});
  const [resReassignMap, setResReassignMap] = useState<Record<string, string>>({});

  // Per-warning penalty selections
  const [warnPenaltyMap, setWarnPenaltyMap] = useState<Record<string, WarningPenaltyStatus>>({});
  const [warnNoteMap, setWarnNoteMap] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, slotList, todayBk, tmrwBk, repList, warnList, blkList] = await Promise.all([
        parksmartApi.getSettings(),
        parksmartApi.getSlots(),
        parksmartApi.getBookingsByDate(todayISO),
        parksmartApi.getBookingsByDate(tomorrowISO),
        parksmartApi.getReports(),
        parksmartApi.getWarnings(),
        parksmartApi.getBlockedDates(),
      ]);

      setSettings(cfg);
      setTotalSlotsInput(String(cfg.total_slots));
      setReleaseTimeInput(cfg.no_show_release_time);
      setCampusNameInput(cfg.campus_name);
      setSlots(slotList);
      setTodayBookings(todayBk);
      setTomorrowBookings(tmrwBk);
      setReports(repList);
      setWarnings(warnList);
      setBlockedDates(blkList);

      // Compute free slots for each open report's booking_date
      const uniqueDates = Array.from(
        new Set(repList.filter((r) => r.status === 'open').map((r) => r.booking_date)),
      );
      const freeEntries = await Promise.all(
        uniqueDates.map(async (d) => [d, await parksmartApi.getFreeSlots(d)] as const),
      );
      setFreeSlotsByDate(Object.fromEntries(freeEntries));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [todayISO, tomorrowISO]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user) return null;

  const openReports = reports.filter((r) => r.status === 'open');
  const todayArrived = todayBookings.filter((b) => b.status === 'arrived').length;
  const todayPending = todayBookings.filter((b) => b.status === 'booked').length;

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const updated = await parksmartApi.updateSettings({
        total_slots: Number(totalSlotsInput),
        no_show_release_time: releaseTimeInput,
        campus_name: campusNameInput,
      });
      setSuccess(
        `Settings saved: ${updated.total_slots} active slots, daily no-show release at ${updated.no_show_release_time}.`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerReleaseJob = async () => {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const { releasedCount } = await parksmartApi.runNoShowReleaseJob(todayISO);
      setSuccess(
        releasedCount > 0
          ? `No-show release completed: ${releasedCount} unclaimed booking(s) released and warnings issued.`
          : `No unclaimed bookings remaining for ${todayISO}.`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Release job failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveReport = async (rep: OccupiedReportWithDetails) => {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const action = resActionMap[rep.id] ?? 'fined_offender';
      const fineVal = Number(resFineMap[rep.id] ?? '250');
      const reassignRaw = resReassignMap[rep.id];
      const reassignSlotId = reassignRaw ? Number(reassignRaw) : null;

      await parksmartApi.resolveOccupiedReport({
        reportId: rep.id,
        adminId: user.id,
        action,
        fineAmount: action === 'fined_offender' ? fineVal : null,
        reassignSlotId,
      });
      setSuccess(
        `Report for ${rep.slot_label} resolved (${action.replace(/_/g, ' ')})${
          reassignSlotId ? ` and student reassigned to bay B-${String(reassignSlotId).padStart(2, '0')}` : ''
        }.`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resolve report.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateWarning = async (w: WarningWithDetails) => {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await parksmartApi.updateWarningPenalty({
        warningId: w.id,
        penaltyStatus: warnPenaltyMap[w.id] ?? w.penalty_status,
        penaltyNote: warnNoteMap[w.id] ?? w.penalty_note ?? '',
        adminId: user.id,
      });
      setSuccess(`Penalty decision saved for ${w.student_name}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update penalty.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddBlockedDate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await parksmartApi.addBlockedDate(blockDateInput, blockReasonInput, user.id);
      setBlockReasonInput('');
      setSuccess(`Blocked parking reservations on ${blockDateInput}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add blocked date.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBlockedDate = async (id: string) => {
    setError(null);
    setBusy(true);
    try {
      await parksmartApi.removeBlockedDate(id);
      setSuccess('Removed blocked date.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove blocked date.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Admin Operations Console"
      subtitle={`${settings?.campus_name ?? 'Campus Parking'} · Control slot capacity, no-show release cutoff, occupied reports, and penalties`}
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

      {/* 4-Column Operational KPI Bar */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active bike bays</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#0b1d3a]">
            {slots.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {tomorrowBookings.length} booked for tomorrow
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Today’s check-ins</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#007d6d]">
            {todayArrived} / {todayBookings.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {todayPending} pending · cutoff {settings?.no_show_release_time ?? '09:30'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Open occupied reports</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-amber-700">
            {openReports.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">{reports.length} total logged</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">No-show warnings</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#0b1d3a]">
            {warnings.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {blockedDates.length} blocked date(s)
          </div>
        </div>
      </div>

      {/* Segmented Workspace Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mb-6 flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1"
      >
        {(
          [
            { id: 'reports', label: `Occupied Reports (${openReports.length})` },
            { id: 'settings', label: 'Slot Capacity & Release Job' },
            { id: 'warnings', label: `Warnings & Penalties (${warnings.length})` },
            { id: 'blocked', label: `Blocked Dates (${blockedDates.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`h-10 rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-[#0b1d3a] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b1d3a]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-white" />
      ) : (
        <>
          {/* TAB 1: OCCUPIED SLOT REPORTS & REASSIGNMENT */}
          {tab === 'reports' && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-[#0b1d3a]">
                  Occupied Bay Reports & Student Reassignment
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Resolve student reports by fining the offender or escalating to college authorities, and optionally reassigning the student to a free bay.
                </p>
              </div>

              {reports.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No occupied-slot reports filed yet.
                </p>
              ) : (
                <div className="mt-5 space-y-5">
                  {reports.map((rep) => {
                    const freeChoices = freeSlotsByDate[rep.booking_date] ?? [];
                    const currentAction = resActionMap[rep.id] ?? 'fined_offender';
                    return (
                      <article
                        key={rep.id}
                        className="rounded-lg border border-slate-200 bg-[#f8fafc] p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-bold text-[#0b1d3a]">
                            Bay {rep.slot_label} · {rep.booking_date} · Reported by{' '}
                            {rep.reporter_name} ({rep.reporter_student_id})
                          </div>
                          <span
                            className={`font-mono text-xs font-semibold uppercase ${
                              rep.status === 'open' ? 'text-amber-700' : 'text-[#007d6d]'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-slate-700">{rep.notes}</p>
                        <div className="mt-1 font-mono text-xs text-slate-500">
                          Offender bike plate: {rep.offender_bike_number ?? 'Not provided'}
                        </div>

                        {rep.status === 'open' ? (
                          <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <label
                                htmlFor={`action-${rep.id}`}
                                className="block text-xs font-semibold text-slate-700"
                              >
                                Disciplinary action
                              </label>
                              <select
                                id={`action-${rep.id}`}
                                value={currentAction}
                                onChange={(e) =>
                                  setResActionMap((prev) => ({
                                    ...prev,
                                    [rep.id]: e.target.value as ReportResolutionAction,
                                  }))
                                }
                                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-[#0b1d3a]"
                              >
                                <option value="fined_offender">Fine offender</option>
                                <option value="reported_to_college">Report to college</option>
                                <option value="reassigned_only">Reassign student only</option>
                                <option value="dismissed">Dismiss report</option>
                              </select>
                            </div>

                            {currentAction === 'fined_offender' && (
                              <div>
                                <label
                                  htmlFor={`fine-${rep.id}`}
                                  className="block text-xs font-semibold text-slate-700"
                                >
                                  Fine amount (₹)
                                </label>
                                <input
                                  id={`fine-${rep.id}`}
                                  type="number"
                                  min={50}
                                  step={50}
                                  value={resFineMap[rep.id] ?? '250'}
                                  onChange={(e) =>
                                    setResFineMap((prev) => ({
                                      ...prev,
                                      [rep.id]: e.target.value,
                                    }))
                                  }
                                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-[#0b1d3a]"
                                />
                              </div>
                            )}

                            <div>
                              <label
                                htmlFor={`reassign-${rep.id}`}
                                className="block text-xs font-semibold text-slate-700"
                              >
                                Reassign student to free bay
                              </label>
                              <select
                                id={`reassign-${rep.id}`}
                                value={resReassignMap[rep.id] ?? ''}
                                onChange={(e) =>
                                  setResReassignMap((prev) => ({
                                    ...prev,
                                    [rep.id]: e.target.value,
                                  }))
                                }
                                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-[#0b1d3a]"
                              >
                                <option value="">No reassignment</option>
                                {freeChoices.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label} ({s.zone})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleResolveReport(rep)}
                                className="h-10 w-full rounded-lg bg-[#0b1d3a] px-4 text-xs font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                              >
                                Resolve report
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
                            Resolution:{' '}
                            <span className="font-semibold text-[#0b1d3a]">
                              {rep.resolution_action?.replace(/_/g, ' ')}
                            </span>
                            {rep.fine_amount ? ` · Fine ₹${rep.fine_amount}` : ''}
                            {rep.reassigned_slot_label
                              ? ` · Reassigned to ${rep.reassigned_slot_label}`
                              : ''}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: SLOT CAPACITY, RELEASE TIME & DAILY RELEASE JOB */}
          {tab === 'settings' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
                  <Settings className="h-4 w-4 text-[#007d6d]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#0b1d3a]">Lot Capacity & Cutoff Time</h2>
                </div>

                <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="campusName"
                      className="block text-sm font-semibold text-[#0b1d3a]"
                    >
                      Campus name
                    </label>
                    <input
                      id="campusName"
                      type="text"
                      value={campusNameInput}
                      onChange={(e) => setCampusNameInput(e.target.value)}
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-[#0b1d3a]"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="totalSlots"
                        className="block text-sm font-semibold text-[#0b1d3a]"
                      >
                        Total active bike slots (5–100)
                      </label>
                      <input
                        id="totalSlots"
                        type="number"
                        min={5}
                        max={100}
                        value={totalSlotsInput}
                        onChange={(e) => setTotalSlotsInput(e.target.value)}
                        required
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-[#0b1d3a]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="releaseTime"
                        className="block text-sm font-semibold text-[#0b1d3a]"
                      >
                        Daily no-show release time
                      </label>
                      <input
                        id="releaseTime"
                        type="time"
                        value={releaseTimeInput}
                        onChange={(e) => setReleaseTimeInput(e.target.value)}
                        required
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-[#0b1d3a]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="h-11 rounded-lg bg-[#0b1d3a] px-6 text-sm font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                  >
                    {busy ? 'Saving...' : 'Save configuration'}
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
                <h2 className="text-lg font-bold text-[#0b1d3a]">Daily No-Show Release Job</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Runs automatically via Supabase Scheduled Function at{' '}
                  <span className="font-mono font-semibold text-[#0b1d3a]">
                    {settings?.no_show_release_time ?? '09:30'}
                  </span>
                  . Unclaimed bookings for today ({todayISO}) are marked{' '}
                  <span className="font-mono">no_show</span> and each absent student receives a
                  warning.
                </p>

                <div className="mt-4 rounded-lg border border-slate-200 bg-[#f8fafc] p-4 text-xs text-slate-600">
                  Currently unarrived bookings for today:{' '}
                  <span className="font-mono font-bold text-[#0b1d3a]">{todayPending}</span>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleTriggerReleaseJob()}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#00bfa6] px-5 text-sm font-bold text-[#0b1d3a] hover:bg-[#00a38d] disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Run no-show release now</span>
                </button>
              </section>
            </div>
          )}

          {/* TAB 3: WARNINGS & PENALTY DECISIONS */}
          {tab === 'warnings' && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
                <ShieldAlert className="h-4 w-4 text-[#007d6d]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0b1d3a]">
                  Student No-Show Warnings & Penalty Decisions
                </h2>
              </div>

              {warnings.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No student warnings recorded yet.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {warnings.map((w) => (
                    <article
                      key={w.id}
                      className="rounded-lg border border-slate-200 bg-[#f8fafc] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#0b1d3a]">
                          {w.student_name}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({w.student_id_code} · {w.bike_number ?? 'No plate'})
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-500">{w.warning_date}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700">{w.reason}</p>

                      <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-12">
                        <div className="sm:col-span-4">
                          <label
                            htmlFor={`penalty-${w.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Further penalty
                          </label>
                          <select
                            id={`penalty-${w.id}`}
                            value={warnPenaltyMap[w.id] ?? w.penalty_status}
                            onChange={(e) =>
                              setWarnPenaltyMap((prev) => ({
                                ...prev,
                                [w.id]: e.target.value as WarningPenaltyStatus,
                              }))
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-[#0b1d3a]"
                          >
                            <option value="warning_only">Warning only</option>
                            <option value="fine_issued">Issue fine</option>
                            <option value="suspended_3_days">Suspend booking (3 days)</option>
                            <option value="reported_to_college">Report to college</option>
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          <label
                            htmlFor={`note-${w.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Admin decision note
                          </label>
                          <input
                            id={`note-${w.id}`}
                            type="text"
                            placeholder="Optional disciplinary note..."
                            value={warnNoteMap[w.id] ?? w.penalty_note ?? ''}
                            onChange={(e) =>
                              setWarnNoteMap((prev) => ({ ...prev, [w.id]: e.target.value }))
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#0b1d3a]"
                          />
                        </div>

                        <div className="flex items-end sm:col-span-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateWarning(w)}
                            className="h-10 w-full rounded-lg bg-[#0b1d3a] px-4 text-xs font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                          >
                            Save decision
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: BLOCKED DATES */}
          {tab === 'blocked' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
                  <CalendarOff className="h-4 w-4 text-[#007d6d]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#0b1d3a]">Block a Campus Date</h2>
                </div>

                <form onSubmit={handleAddBlockedDate} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="blockDate"
                      className="block text-sm font-semibold text-[#0b1d3a]"
                    >
                      Date
                    </label>
                    <input
                      id="blockDate"
                      type="date"
                      value={blockDateInput}
                      onChange={(e) => setBlockDateInput(e.target.value)}
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-[#0b1d3a]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="blockReason"
                      className="block text-sm font-semibold text-[#0b1d3a]"
                    >
                      Closure reason
                    </label>
                    <input
                      id="blockReason"
                      type="text"
                      placeholder="Annual Sports Day / Lot resurfacing"
                      value={blockReasonInput}
                      onChange={(e) => setBlockReasonInput(e.target.value)}
                      required
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-[#0b1d3a]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="h-11 w-full rounded-lg bg-[#0b1d3a] px-5 text-sm font-semibold text-white hover:bg-[#132b52] disabled:opacity-50"
                  >
                    Block date
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
                <h2 className="border-b border-slate-200 pb-4 text-lg font-bold text-[#0b1d3a]">
                  Scheduled Blocked Dates
                </h2>
                {blockedDates.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No blocked dates scheduled. All upcoming days are open for next-day booking.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-200">
                    {blockedDates.map((bd) => (
                      <li
                        key={bd.id}
                        className="flex items-center justify-between gap-4 py-3.5 text-sm"
                      >
                        <div>
                          <div className="font-mono font-bold text-[#0b1d3a]">
                            {bd.blocked_date}
                          </div>
                          <div className="text-xs text-slate-600">{bd.reason}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRemoveBlockedDate(bd.id)}
                          aria-label={`Unblock ${bd.blocked_date}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
