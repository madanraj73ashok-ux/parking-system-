import type {
  BlockedDate,
  Booking,
  BookingWithDetails,
  OccupiedReport,
  OccupiedReportWithDetails,
  ParkingSettings,
  Profile,
  ReportResolutionAction,
  Slot,
  WarningPenaltyStatus,
  WarningWithDetails,
} from '../types/parksmart';
import {
  computeNoShowReleases,
  generateQrToken,
  getFreeSlotsForDate,
  getTomorrowISO,
  isValidBikeNumber,
  normalizeBikeNumber,
  reconcileSlotCapacity,
  validateBookingCreation,
} from './rules';
import { loadMockDb, saveMockDb } from './mockDb';
import { USE_MOCK_MODE, supabase } from './supabase';

function enrichBookings(
  bookings: Booking[],
  profiles: Profile[],
  slots: Slot[],
): BookingWithDetails[] {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const slotMap = new Map(slots.map((s) => [s.id, s]));

  return bookings.map((b) => {
    const prof = profileMap.get(b.user_id);
    const slot = slotMap.get(b.slot_id);
    return {
      ...b,
      student_name: prof?.full_name ?? 'Unknown Student',
      student_id_code: prof?.student_id ?? 'N/A',
      slot_label: slot?.label ?? `B-${String(b.slot_id).padStart(2, '0')}`,
      slot_number: slot?.slot_number ?? b.slot_id,
      slot_zone: slot?.zone ?? 'Campus Bay',
    };
  });
}

function enrichReports(
  reports: OccupiedReport[],
  profiles: Profile[],
  slots: Slot[],
): OccupiedReportWithDetails[] {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const slotMap = new Map(slots.map((s) => [s.id, s]));

  return reports
    .map((r) => {
      const prof = profileMap.get(r.reported_by);
      const slot = slotMap.get(r.slot_id);
      const reassigned = r.reassigned_slot_id ? slotMap.get(r.reassigned_slot_id) : null;
      return {
        ...r,
        reporter_name: prof?.full_name ?? 'Unknown Student',
        reporter_student_id: prof?.student_id ?? 'N/A',
        slot_label: slot?.label ?? `B-${String(r.slot_id).padStart(2, '0')}`,
        reassigned_slot_label: reassigned?.label ?? null,
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export const parksmartApi = {
  async getSettings(): Promise<ParkingSettings> {
    if (USE_MOCK_MODE || !supabase) {
      return loadMockDb().settings;
    }
    const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
    if (error) throw new Error(error.message);
    return data as ParkingSettings;
  },

  async getSlots(): Promise<Slot[]> {
    if (USE_MOCK_MODE || !supabase) {
      return loadMockDb()
        .slots.filter((s) => s.is_active)
        .sort((a, b) => a.slot_number - b.slot_number);
    }
    const { data, error } = await supabase
      .from('slots')
      .select('*')
      .eq('is_active', true)
      .order('slot_number', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Slot[];
  },

  async getBlockedDates(): Promise<BlockedDate[]> {
    if (USE_MOCK_MODE || !supabase) {
      return loadMockDb().blockedDates.sort((a, b) =>
        a.blocked_date.localeCompare(b.blocked_date),
      );
    }
    const { data, error } = await supabase
      .from('blocked_dates')
      .select('*')
      .order('blocked_date', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as BlockedDate[];
  },

  async getBookingsByDate(dateISO: string): Promise<BookingWithDetails[]> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const profiles = db.accounts.map((a) => a.profile);
      const filtered = db.bookings.filter((b) => b.booking_date === dateISO);
      return enrichBookings(filtered, profiles, db.slots).sort(
        (a, b) => a.slot_number - b.slot_number,
      );
    }
    const [bRes, pRes, sRes] = await Promise.all([
      supabase.from('bookings').select('*').eq('booking_date', dateISO),
      supabase.from('profiles').select('*'),
      supabase.from('slots').select('*'),
    ]);
    if (bRes.error) throw new Error(bRes.error.message);
    return enrichBookings(
      (bRes.data ?? []) as Booking[],
      (pRes.data ?? []) as Profile[],
      (sRes.data ?? []) as Slot[],
    ).sort((a, b) => a.slot_number - b.slot_number);
  },

  async getAllBookingsForUser(userId: string): Promise<BookingWithDetails[]> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const profiles = db.accounts.map((a) => a.profile);
      const filtered = db.bookings.filter((b) => b.user_id === userId);
      return enrichBookings(filtered, profiles, db.slots).sort((a, b) =>
        b.booking_date.localeCompare(a.booking_date),
      );
    }
    const [bRes, pRes, sRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('*')
        .eq('user_id', userId)
        .order('booking_date', { ascending: false }),
      supabase.from('profiles').select('*').eq('id', userId),
      supabase.from('slots').select('*'),
    ]);
    if (bRes.error) throw new Error(bRes.error.message);
    return enrichBookings(
      (bRes.data ?? []) as Booking[],
      (pRes.data ?? []) as Profile[],
      (sRes.data ?? []) as Slot[],
    );
  },

  async createTomorrowBooking(user: Profile, slotId: number): Promise<BookingWithDetails> {
    const tomorrow = getTomorrowISO();

    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const validation = validateBookingCreation({
        userId: user.id,
        bikeNumber: user.bike_number,
        slotId,
        bookingDate: tomorrow,
        slots: db.slots,
        bookings: db.bookings,
        blockedDates: db.blockedDates,
      });
      if (!validation.ok) {
        throw new Error(validation.error);
      }

      const slot = db.slots.find((s) => s.id === slotId)!;
      const cleanBike = normalizeBikeNumber(user.bike_number!);
      const newBooking: Booking = {
        id: `bk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        user_id: user.id,
        slot_id: slot.id,
        booking_date: tomorrow,
        bike_number: cleanBike,
        qr_token: generateQrToken(tomorrow, slot.slot_number, user.student_id, cleanBike),
        status: 'booked',
        arrived_at: null,
        verified_by: null,
        created_at: new Date().toISOString(),
      };

      db.bookings.push(newBooking);
      saveMockDb(db);
      return enrichBookings([newBooking], db.accounts.map((a) => a.profile), db.slots)[0];
    }

    if (!user.bike_number || !isValidBikeNumber(user.bike_number)) {
      throw new Error('Please register a valid bike number first.');
    }

    const slots = await this.getSlots();
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) throw new Error('Selected slot is unavailable.');

    const cleanBike = normalizeBikeNumber(user.bike_number);
    const qrToken = generateQrToken(tomorrow, slot.slot_number, user.student_id, cleanBike);

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        user_id: user.id,
        slot_id: slotId,
        booking_date: tomorrow,
        bike_number: cleanBike,
        qr_token: qrToken,
        status: 'booked',
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return enrichBookings([data as Booking], [user], slots)[0];
  },

  async updateUserBikeNumber(userId: string, bikeNumber: string): Promise<Profile> {
    const clean = normalizeBikeNumber(bikeNumber);
    if (!isValidBikeNumber(clean)) {
      throw new Error('Enter a valid bike registration number (e.g. TN-09-BK-1042).');
    }

    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const acc = db.accounts.find((a) => a.profile.id === userId);
      if (!acc) throw new Error('Account not found.');
      acc.profile.bike_number = clean;
      saveMockDb(db);
      return { ...acc.profile };
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ bike_number: clean })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data as Profile;
  },

  async verifyBookingByQuery(query: string, dateISO: string): Promise<BookingWithDetails[]> {
    const q = query.trim().toUpperCase();
    const bookings = await this.getBookingsByDate(dateISO);
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.qr_token.toUpperCase() === q ||
        b.qr_token.toUpperCase().includes(q) ||
        b.bike_number.toUpperCase().includes(q) ||
        b.student_id_code.toUpperCase().includes(q) ||
        b.slot_label.toUpperCase().includes(q),
    );
  },

  async markBookingArrived(bookingId: string, guardId: string): Promise<BookingWithDetails> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const target = db.bookings.find((b) => b.id === bookingId);
      if (!target) throw new Error('Booking not found.');
      if (target.status === 'no_show' || target.status === 'released') {
        throw new Error('This booking has already been released as a no-show.');
      }
      target.status = 'arrived';
      target.arrived_at = new Date().toISOString();
      target.verified_by = guardId;
      saveMockDb(db);
      return enrichBookings([target], db.accounts.map((a) => a.profile), db.slots)[0];
    }

    const { data, error } = await supabase
      .from('bookings')
      .update({
        status: 'arrived',
        arrived_at: new Date().toISOString(),
        verified_by: guardId,
      })
      .eq('id', bookingId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    const [pRes, sRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', data.user_id),
      supabase.from('slots').select('*'),
    ]);
    return enrichBookings(
      [data as Booking],
      (pRes.data ?? []) as Profile[],
      (sRes.data ?? []) as Slot[],
    )[0];
  },

  async reportOccupiedSlot(input: {
    booking: BookingWithDetails;
    reportedBy: string;
    offenderBikeNumber: string;
    notes: string;
  }): Promise<OccupiedReport> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const alreadyOpen = db.reports.find(
        (r) => r.booking_id === input.booking.id && r.status === 'open',
      );
      if (alreadyOpen) {
        throw new Error('An open report already exists for this booking.');
      }

      const report: OccupiedReport = {
        id: `rep-${Date.now()}`,
        booking_id: input.booking.id,
        slot_id: input.booking.slot_id,
        reported_by: input.reportedBy,
        booking_date: input.booking.booking_date,
        offender_bike_number: input.offenderBikeNumber.trim()
          ? normalizeBikeNumber(input.offenderBikeNumber)
          : null,
        notes: input.notes.trim() || 'Unauthorized bike parked in reserved slot.',
        status: 'open',
        resolution_action: null,
        fine_amount: null,
        reassigned_slot_id: null,
        resolved_by: null,
        resolved_at: null,
        created_at: new Date().toISOString(),
      };
      db.reports.unshift(report);
      saveMockDb(db);
      return report;
    }

    const { data, error } = await supabase
      .from('reports')
      .insert({
        booking_id: input.booking.id,
        slot_id: input.booking.slot_id,
        reported_by: input.reportedBy,
        booking_date: input.booking.booking_date,
        offender_bike_number: input.offenderBikeNumber.trim()
          ? normalizeBikeNumber(input.offenderBikeNumber)
          : null,
        notes: input.notes.trim() || 'Unauthorized bike parked in reserved slot.',
        status: 'open',
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data as OccupiedReport;
  },

  async getReports(userId?: string): Promise<OccupiedReportWithDetails[]> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const filtered = userId
        ? db.reports.filter((r) => r.reported_by === userId)
        : db.reports;
      return enrichReports(filtered, db.accounts.map((a) => a.profile), db.slots);
    }
    let query = supabase.from('reports').select('*').order('created_at', { ascending: false });
    if (userId) query = query.eq('reported_by', userId);
    const [rRes, pRes, sRes] = await Promise.all([
      query,
      supabase.from('profiles').select('*'),
      supabase.from('slots').select('*'),
    ]);
    if (rRes.error) throw new Error(rRes.error.message);
    return enrichReports(
      (rRes.data ?? []) as OccupiedReport[],
      (pRes.data ?? []) as Profile[],
      (sRes.data ?? []) as Slot[],
    );
  },

  async getFreeSlots(dateISO: string): Promise<Slot[]> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      return getFreeSlotsForDate(db.slots, db.bookings, dateISO);
    }
    const [slots, bookings] = await Promise.all([
      this.getSlots(),
      this.getBookingsByDate(dateISO),
    ]);
    return getFreeSlotsForDate(slots, bookings, dateISO);
  },

  async resolveOccupiedReport(input: {
    reportId: string;
    adminId: string;
    action: ReportResolutionAction;
    fineAmount?: number | null;
    reassignSlotId?: number | null;
  }): Promise<void> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const report = db.reports.find((r) => r.id === input.reportId);
      if (!report) throw new Error('Report not found.');

      if (input.reassignSlotId) {
        const freeSlots = getFreeSlotsForDate(db.slots, db.bookings, report.booking_date);
        const chosen = freeSlots.find((s) => s.id === input.reassignSlotId);
        if (!chosen) {
          throw new Error('Selected reassignment bay is no longer free.');
        }
        const booking = db.bookings.find((b) => b.id === report.booking_id);
        if (booking) {
          const student = db.accounts.find((a) => a.profile.id === booking.user_id)?.profile;
          booking.slot_id = chosen.id;
          booking.qr_token = generateQrToken(
            booking.booking_date,
            chosen.slot_number,
            student?.student_id ?? 'STUDENT',
            booking.bike_number,
          );
        }
        report.reassigned_slot_id = chosen.id;
      }

      report.status = 'resolved';
      report.resolution_action = input.action;
      report.fine_amount = input.action === 'fined_offender' ? (input.fineAmount ?? 250) : null;
      report.resolved_by = input.adminId;
      report.resolved_at = new Date().toISOString();
      saveMockDb(db);
      return;
    }

    if (input.reassignSlotId) {
      const { data: rep } = await supabase
        .from('reports')
        .select('booking_id')
        .eq('id', input.reportId)
        .single();
      if (rep?.booking_id) {
        const { error: bkErr } = await supabase
          .from('bookings')
          .update({ slot_id: input.reassignSlotId })
          .eq('id', rep.booking_id);
        if (bkErr) throw new Error(bkErr.message);
      }
    }

    const { error } = await supabase
      .from('reports')
      .update({
        status: 'resolved',
        resolution_action: input.action,
        fine_amount: input.action === 'fined_offender' ? (input.fineAmount ?? 250) : null,
        reassigned_slot_id: input.reassignSlotId ?? null,
        resolved_by: input.adminId,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', input.reportId);

    if (error) throw new Error(error.message);
  },

  async getWarnings(userId?: string): Promise<WarningWithDetails[]> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const profileMap = new Map(db.accounts.map((a) => [a.profile.id, a.profile]));
      const list = userId ? db.warnings.filter((w) => w.user_id === userId) : db.warnings;
      return list
        .map((w) => {
          const p = profileMap.get(w.user_id);
          return {
            ...w,
            student_name: p?.full_name ?? 'Unknown Student',
            student_id_code: p?.student_id ?? 'N/A',
            bike_number: p?.bike_number ?? null,
          };
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    }

    let query = supabase.from('warnings').select('*').order('created_at', { ascending: false });
    if (userId) query = query.eq('user_id', userId);
    const [wRes, pRes] = await Promise.all([query, supabase.from('profiles').select('*')]);
    if (wRes.error) throw new Error(wRes.error.message);
    const profileMap = new Map(((pRes.data ?? []) as Profile[]).map((p) => [p.id, p]));
    return ((wRes.data ?? []) as WarningWithDetails[]).map((w) => {
      const p = profileMap.get(w.user_id);
      return {
        ...w,
        student_name: p?.full_name ?? 'Unknown Student',
        student_id_code: p?.student_id ?? 'N/A',
        bike_number: p?.bike_number ?? null,
      };
    });
  },

  async updateWarningPenalty(input: {
    warningId: string;
    penaltyStatus: WarningPenaltyStatus;
    penaltyNote: string;
    adminId: string;
  }): Promise<void> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const w = db.warnings.find((item) => item.id === input.warningId);
      if (!w) throw new Error('Warning record not found.');
      w.penalty_status = input.penaltyStatus;
      w.penalty_note = input.penaltyNote.trim() || null;
      w.decided_by = input.adminId;
      saveMockDb(db);
      return;
    }

    const { error } = await supabase
      .from('warnings')
      .update({
        penalty_status: input.penaltyStatus,
        penalty_note: input.penaltyNote.trim() || null,
        decided_by: input.adminId,
      })
      .eq('id', input.warningId);
    if (error) throw new Error(error.message);
  },

  async updateSettings(input: {
    total_slots: number;
    no_show_release_time: string;
    campus_name?: string;
  }): Promise<ParkingSettings> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      db.slots = reconcileSlotCapacity(db.slots, input.total_slots);
      db.settings = {
        ...db.settings,
        total_slots: Math.max(5, Math.min(100, Math.round(input.total_slots))),
        no_show_release_time: input.no_show_release_time,
        campus_name: input.campus_name?.trim() || db.settings.campus_name,
        updated_at: new Date().toISOString(),
      };
      saveMockDb(db);
      return { ...db.settings };
    }

    const { error: capErr } = await supabase.rpc('sync_slot_capacity', {
      p_total_slots: input.total_slots,
    });
    if (capErr) throw new Error(capErr.message);

    const { data, error } = await supabase
      .from('settings')
      .update({
        no_show_release_time: input.no_show_release_time,
        campus_name: input.campus_name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as ParkingSettings;
  },

  async runNoShowReleaseJob(targetDateISO: string): Promise<{ releasedCount: number }> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const { updatedBookings, newWarnings, releasedCount } = computeNoShowReleases(
        db.bookings,
        db.warnings,
        targetDateISO,
        db.settings,
      );
      db.bookings = updatedBookings;
      db.warnings = [...newWarnings, ...db.warnings];
      saveMockDb(db);
      return { releasedCount };
    }

    const { data, error } = await supabase.rpc('release_no_show_bookings', {
      p_target_date: targetDateISO,
    });
    if (error) throw new Error(error.message);
    return { releasedCount: Number(data ?? 0) };
  },

  async addBlockedDate(dateISO: string, reason: string, adminId: string): Promise<BlockedDate> {
    if (!dateISO || !reason.trim()) {
      throw new Error('Provide both a date and a reason.');
    }
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      if (db.blockedDates.some((b) => b.blocked_date === dateISO)) {
        throw new Error(`${dateISO} is already blocked.`);
      }
      const item: BlockedDate = {
        id: `blk-${Date.now()}`,
        blocked_date: dateISO,
        reason: reason.trim(),
        created_by: adminId,
        created_at: new Date().toISOString(),
      };
      db.blockedDates.push(item);
      saveMockDb(db);
      return item;
    }

    const { data, error } = await supabase
      .from('blocked_dates')
      .insert({
        blocked_date: dateISO,
        reason: reason.trim(),
        created_by: adminId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as BlockedDate;
  },

  async removeBlockedDate(id: string): Promise<void> {
    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      db.blockedDates = db.blockedDates.filter((b) => b.id !== id);
      saveMockDb(db);
      return;
    }
    const { error } = await supabase.from('blocked_dates').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async getAllProfiles(): Promise<Profile[]> {
    if (USE_MOCK_MODE || !supabase) {
      return loadMockDb().accounts.map((a) => a.profile);
    }
    const { data, error } = await supabase.from('profiles').select('*').order('student_id');
    if (error) throw new Error(error.message);
    return (data ?? []) as Profile[];
  },
};
