import type {
  BlockedDate,
  Booking,
  ParkingSettings,
  Slot,
  WarningRecord,
} from '../types/parksmart';

/**
 * Formats a Date into local YYYY-MM-DD.
 */
export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(now: Date = new Date()): string {
  return formatDateISO(now);
}

/**
 * Parksmart Rule: Students may ONLY book for the next calendar day.
 */
export function getTomorrowISO(now: Date = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return formatDateISO(next);
}

export function formatSlotLabel(slotNumber: number): string {
  return `B-${String(slotNumber).padStart(2, '0')}`;
}

export function getSlotZone(slotNumber: number): string {
  if (slotNumber <= 10) return 'North Shade';
  if (slotNumber <= 20) return 'Central Bay';
  return 'East Annex';
}

export function normalizeBikeNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export function isValidBikeNumber(raw: string): boolean {
  const cleaned = normalizeBikeNumber(raw);
  // Accepts standard Indian / college plates like TN-09-BK-1042, KA01AB1234, MH-12-XY-9988
  return /^[A-Z0-9-]{5,16}$/.test(cleaned) && /[A-Z]/.test(cleaned) && /[0-9]/.test(cleaned);
}

export function generateQrToken(
  bookingDate: string,
  slotNumber: number,
  studentIdCode: string,
  bikeNumber: string,
): string {
  const compactDate = bookingDate.replace(/-/g, '');
  const cleanStudent = studentIdCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanBike = normalizeBikeNumber(bikeNumber).replace(/[^A-Z0-9]/g, '');
  return `PARKSMART:${compactDate}:S${String(slotNumber).padStart(2, '0')}:${cleanStudent}:${cleanBike}`;
}

export interface BookingValidationInput {
  userId: string;
  bikeNumber: string | null;
  slotId: number;
  bookingDate: string;
  now?: Date;
  slots: Slot[];
  bookings: Booking[];
  blockedDates: BlockedDate[];
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Pure validator enforcing all Parksmart booking rules:
 * 1. Next-day booking only.
 * 2. Date cannot be blocked by admin.
 * 3. Student must have a registered bike number.
 * 4. Slot must exist and be active.
 * 5. One booking per student per day.
 * 6. One booking per slot per day.
 */
export function validateBookingCreation(input: BookingValidationInput): ValidationResult {
  const tomorrow = getTomorrowISO(input.now);

  if (input.bookingDate !== tomorrow) {
    return {
      ok: false,
      error: `Bookings are only allowed for tomorrow (${tomorrow}).`,
    };
  }

  const blocked = input.blockedDates.find((b) => b.blocked_date === input.bookingDate);
  if (blocked) {
    return {
      ok: false,
      error: `Parking is closed on ${input.bookingDate}: ${blocked.reason}`,
    };
  }

  if (!input.bikeNumber || !isValidBikeNumber(input.bikeNumber)) {
    return {
      ok: false,
      error: 'A valid registered bike number is required before booking.',
    };
  }

  const slot = input.slots.find((s) => s.id === input.slotId && s.is_active);
  if (!slot) {
    return {
      ok: false,
      error: 'Selected parking slot is unavailable.',
    };
  }

  const existingUserBooking = input.bookings.find(
    (b) =>
      b.user_id === input.userId &&
      b.booking_date === input.bookingDate &&
      b.status !== 'released',
  );
  if (existingUserBooking) {
    return {
      ok: false,
      error: 'You already hold a booking for tomorrow. Only one booking per day is allowed.',
    };
  }

  const existingSlotBooking = input.bookings.find(
    (b) =>
      b.slot_id === input.slotId &&
      b.booking_date === input.bookingDate &&
      (b.status === 'booked' || b.status === 'arrived'),
  );
  if (existingSlotBooking) {
    return {
      ok: false,
      error: `${slot.label} is already reserved for ${input.bookingDate}.`,
    };
  }

  return { ok: true };
}

/**
 * Parksmart Rule: No cancellation after booking.
 */
export function canStudentCancelBooking(): { allowed: false; reason: string } {
  return {
    allowed: false,
    reason: 'Bookings are final and cannot be cancelled. Unused slots auto-release at the daily cutoff.',
  };
}

/**
 * Checks whether the current local time has reached or passed the admin's release cutoff (HH:MM).
 */
export function isPastReleaseTime(releaseTimeHHMM: string, now: Date = new Date()): boolean {
  const [hStr, mStr] = releaseTimeHHMM.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= h * 60 + m;
}

/**
 * Pure simulation of the daily scheduled no-show release job:
 * Marks every unarrived (`booked`) reservation on `targetDate` as `no_show`
 * (freeing the slot for walk-in/reassignment) and emits a warning record per student.
 */
export function computeNoShowReleases(
  bookings: Booking[],
  existingWarnings: WarningRecord[],
  targetDate: string,
  settings: ParkingSettings,
): {
  updatedBookings: Booking[];
  newWarnings: WarningRecord[];
  releasedCount: number;
} {
  const newWarnings: WarningRecord[] = [];
  let releasedCount = 0;

  const updatedBookings = bookings.map((b) => {
    if (b.booking_date === targetDate && b.status === 'booked') {
      releasedCount += 1;
      const alreadyWarned = existingWarnings.some((w) => w.booking_id === b.id);
      if (!alreadyWarned) {
        newWarnings.push({
          id: `warn-${b.id}`,
          user_id: b.user_id,
          booking_id: b.id,
          reason: `No-show after ${settings.no_show_release_time} cutoff on ${targetDate}. Reserved slot was auto-released.`,
          warning_date: targetDate,
          penalty_status: 'warning_only',
          penalty_note: null,
          decided_by: null,
          created_at: new Date().toISOString(),
        });
      }
      return {
        ...b,
        status: 'no_show' as const,
      };
    }
    return b;
  });

  return { updatedBookings, newWarnings, releasedCount };
}

/**
 * Finds free active slots for a given date (used for visual grid & admin reassignment).
 */
export function getFreeSlotsForDate(
  slots: Slot[],
  bookings: Booking[],
  targetDate: string,
): Slot[] {
  const takenSlotIds = new Set(
    bookings
      .filter(
        (b) =>
          b.booking_date === targetDate &&
          (b.status === 'booked' || b.status === 'arrived'),
      )
      .map((b) => b.slot_id),
  );
  return slots
    .filter((s) => s.is_active && !takenSlotIds.has(s.id))
    .sort((a, b) => a.slot_number - b.slot_number);
}

/**
 * Syncs slot records to an admin-configured total count (preserving existing IDs 1..N).
 */
export function reconcileSlotCapacity(existingSlots: Slot[], desiredCount: number): Slot[] {
  const clamped = Math.max(5, Math.min(100, Math.round(desiredCount)));
  const byNumber = new Map(existingSlots.map((s) => [s.slot_number, s]));
  const result: Slot[] = [];

  for (let n = 1; n <= clamped; n++) {
    const existing = byNumber.get(n);
    if (existing) {
      result.push({ ...existing, is_active: true });
    } else {
      result.push({
        id: n,
        slot_number: n,
        label: formatSlotLabel(n),
        zone: getSlotZone(n),
        is_active: true,
      });
    }
  }

  for (const s of existingSlots) {
    if (s.slot_number > clamped) {
      result.push({ ...s, is_active: false });
    }
  }

  return result.sort((a, b) => a.slot_number - b.slot_number);
}
