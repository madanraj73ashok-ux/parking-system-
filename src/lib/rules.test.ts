import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStudentCancelBooking,
  computeNoShowReleases,
  generateQrToken,
  getFreeSlotsForDate,
  getTodayISO,
  getTomorrowISO,
  isValidBikeNumber,
  normalizeBikeNumber,
  reconcileSlotCapacity,
  validateBookingCreation,
} from './rules';
import { getActiveSceneState, SCENE_CHAPTERS } from '../three/sceneConfig';
import type { BlockedDate, Booking, ParkingSettings, Slot } from '../types/parksmart';

const fixedNow = new Date(2026, 11, 6, 19, 0, 0); // 2026-12-06
const today = getTodayISO(fixedNow);
const tomorrow = getTomorrowISO(fixedNow);

const sampleSlots: Slot[] = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1,
  slot_number: i + 1,
  label: `B-0${i + 1}`,
  zone: 'North Shade',
  is_active: true,
}));

const sampleSettings: ParkingSettings = {
  id: 1,
  total_slots: 5,
  no_show_release_time: '09:30',
  booking_open_hour: 0,
  campus_name: 'Test Campus',
  updated_at: fixedNow.toISOString(),
};

test('next-day booking rule allows tomorrow and rejects today or later dates', () => {
  const ok = validateBookingCreation({
    userId: 'u1',
    bikeNumber: 'TN-09-BK-1042',
    slotId: 1,
    bookingDate: tomorrow,
    now: fixedNow,
    slots: sampleSlots,
    bookings: [],
    blockedDates: [],
  });
  assert.equal(ok.ok, true);

  const sameDay = validateBookingCreation({
    userId: 'u1',
    bikeNumber: 'TN-09-BK-1042',
    slotId: 1,
    bookingDate: today,
    now: fixedNow,
    slots: sampleSlots,
    bookings: [],
    blockedDates: [],
  });
  assert.equal(sameDay.ok, false);
  assert.match(sameDay.error ?? '', /tomorrow/i);
});

test('enforces one booking per student per day and one booking per slot per day', () => {
  const existing: Booking[] = [
    {
      id: 'b1',
      user_id: 'u1',
      slot_id: 2,
      booking_date: tomorrow,
      bike_number: 'TN-09-BK-1042',
      qr_token: 'PARKSMART:1',
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: fixedNow.toISOString(),
    },
  ];

  const dupUser = validateBookingCreation({
    userId: 'u1',
    bikeNumber: 'TN-09-BK-1042',
    slotId: 3,
    bookingDate: tomorrow,
    now: fixedNow,
    slots: sampleSlots,
    bookings: existing,
    blockedDates: [],
  });
  assert.equal(dupUser.ok, false);
  assert.match(dupUser.error ?? '', /one booking per day/i);

  const dupSlot = validateBookingCreation({
    userId: 'u2',
    bikeNumber: 'KA-01-MN-8821',
    slotId: 2,
    bookingDate: tomorrow,
    now: fixedNow,
    slots: sampleSlots,
    bookings: existing,
    blockedDates: [],
  });
  assert.equal(dupSlot.ok, false);
  assert.match(dupSlot.error ?? '', /already reserved/i);
});

test('blocked date prevents booking creation', () => {
  const blocked: BlockedDate[] = [
    {
      id: 'blk1',
      blocked_date: tomorrow,
      reason: 'Convocation ceremony',
      created_by: 'admin',
      created_at: fixedNow.toISOString(),
    },
  ];
  const res = validateBookingCreation({
    userId: 'u1',
    bikeNumber: 'TN-09-BK-1042',
    slotId: 1,
    bookingDate: tomorrow,
    now: fixedNow,
    slots: sampleSlots,
    bookings: [],
    blockedDates: blocked,
  });
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /Convocation/);
});

test('no-cancellation rule is strictly enforced and bike validation works', () => {
  assert.equal(canStudentCancelBooking().allowed, false);
  assert.equal(normalizeBikeNumber(' tn 09 bk 1042 '), 'TN-09-BK-1042');
  assert.equal(isValidBikeNumber('TN-09-BK-1042'), true);
  assert.equal(isValidBikeNumber('12'), false);
  assert.equal(
    generateQrToken('2026-12-07', 7, 'STU-2026-001', 'TN-09-BK-1042'),
    'PARKSMART:20261207:S07:STU2026001:TN09BK1042',
  );
});

test('daily no-show release marks unarrived bookings and issues warnings idempotently', () => {
  const bookings: Booking[] = [
    {
      id: 'b-arrived',
      user_id: 'u1',
      slot_id: 1,
      booking_date: today,
      bike_number: 'TN-09-BK-1042',
      qr_token: 'T1',
      status: 'arrived',
      arrived_at: fixedNow.toISOString(),
      verified_by: 'guard',
      created_at: fixedNow.toISOString(),
    },
    {
      id: 'b-missed',
      user_id: 'u2',
      slot_id: 2,
      booking_date: today,
      bike_number: 'KA-01-MN-8821',
      qr_token: 'T2',
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: fixedNow.toISOString(),
    },
  ];

  const firstRun = computeNoShowReleases(bookings, [], today, sampleSettings);
  assert.equal(firstRun.releasedCount, 1);
  assert.equal(firstRun.newWarnings.length, 1);
  assert.equal(firstRun.updatedBookings[0].status, 'arrived');
  assert.equal(firstRun.updatedBookings[1].status, 'no_show');

  // Re-running does not double-release or duplicate warnings
  const secondRun = computeNoShowReleases(
    firstRun.updatedBookings,
    firstRun.newWarnings,
    today,
    sampleSettings,
  );
  assert.equal(secondRun.releasedCount, 0);
  assert.equal(secondRun.newWarnings.length, 0);
});

test('reconcileSlotCapacity grows and shrinks active slots cleanly', () => {
  const expanded = reconcileSlotCapacity(sampleSlots, 8);
  assert.equal(expanded.filter((s) => s.is_active).length, 8);

  const shrunk = reconcileSlotCapacity(expanded, 6);
  assert.equal(shrunk.filter((s) => s.is_active).length, 6);
  assert.equal(shrunk.filter((s) => !s.is_active).length, 2);

  const free = getFreeSlotsForDate(sampleSlots, [], tomorrow);
  assert.equal(free.length, 5);
});

test('3D scroll scene progress maps cleanly across all 7 chapters', () => {
  assert.equal(SCENE_CHAPTERS.length, 7);
  const start = getActiveSceneState(0);
  assert.equal(start.activeIndex, 0);
  assert.equal(start.opacities[0], 1);

  const mid = getActiveSceneState(0.5);
  assert.equal(mid.activeIndex, 3);
  assert.ok(mid.opacities[3] > 0.95);

  const end = getActiveSceneState(1);
  assert.equal(end.activeIndex, 6);
  assert.equal(end.opacities[6], 1);
});
