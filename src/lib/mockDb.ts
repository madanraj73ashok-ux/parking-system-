import type {
  BlockedDate,
  Booking,
  OccupiedReport,
  ParkingSettings,
  Profile,
  Slot,
  WarningRecord,
} from '../types/parksmart';
import {
  formatSlotLabel,
  generateQrToken,
  getSlotZone,
  getTodayISO,
  getTomorrowISO,
} from './rules';

export interface MockAccount {
  profile: Profile;
  password: string;
}

export interface MockDatabaseState {
  version: number;
  accounts: MockAccount[];
  slots: Slot[];
  bookings: Booking[];
  reports: OccupiedReport[];
  warnings: WarningRecord[];
  settings: ParkingSettings;
  blockedDates: BlockedDate[];
}

const STORAGE_KEY = 'parksmart_mock_db_v1';

export function buildInitialMockState(now: Date = new Date()): MockDatabaseState {
  const today = getTodayISO(now);
  const tomorrow = getTomorrowISO(now);
  const createdAt = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 7).toISOString();

  const accounts: MockAccount[] = [
    {
      password: 'admin123',
      profile: {
        id: '10000000-0000-0000-0000-000000000001',
        student_id: 'ADM-001',
        full_name: 'Dr. Kavitha Raman',
        role: 'admin',
        bike_number: null,
        department: 'Campus Operations',
        created_at: createdAt,
      },
    },
    {
      password: 'guard123',
      profile: {
        id: '10000000-0000-0000-0000-000000000002',
        student_id: 'GRD-001',
        full_name: 'Suresh Kumar',
        role: 'guard',
        bike_number: null,
        department: 'Main Gate Security',
        created_at: createdAt,
      },
    },
    {
      password: 'student123',
      profile: {
        id: '10000000-0000-0000-0000-000000000011',
        student_id: 'STU-2026-001',
        full_name: 'Aarav Mehta',
        role: 'student',
        bike_number: 'TN-09-BK-1042',
        department: 'Computer Science',
        created_at: createdAt,
      },
    },
    {
      password: 'student123',
      profile: {
        id: '10000000-0000-0000-0000-000000000012',
        student_id: 'STU-2026-002',
        full_name: 'Priya Nair',
        role: 'student',
        bike_number: 'TN-07-CX-4419',
        department: 'Mechanical Eng.',
        created_at: createdAt,
      },
    },
    {
      password: 'student123',
      profile: {
        id: '10000000-0000-0000-0000-000000000013',
        student_id: 'STU-2026-003',
        full_name: 'Rohan Verma',
        role: 'student',
        bike_number: 'KA-01-MN-8821',
        department: 'Electrical Eng.',
        created_at: createdAt,
      },
    },
    {
      password: 'student123',
      profile: {
        id: '10000000-0000-0000-0000-000000000014',
        student_id: 'STU-2026-004',
        full_name: 'Ananya Iyer',
        role: 'student',
        bike_number: 'TN-10-RT-3105',
        department: 'Civil Eng.',
        created_at: createdAt,
      },
    },
    {
      password: 'student123',
      profile: {
        id: '10000000-0000-0000-0000-000000000015',
        student_id: 'STU-2026-005',
        full_name: 'Karthik Subramanian',
        role: 'student',
        bike_number: 'TN-09-PQ-7720',
        department: 'Data Science',
        created_at: createdAt,
      },
    },
  ];

  const slots: Slot[] = Array.from({ length: 20 }, (_, i) => {
    const num = i + 1;
    return {
      id: num,
      slot_number: num,
      label: formatSlotLabel(num),
      zone: getSlotZone(num),
      is_active: true,
    };
  });

  const bookings: Booking[] = [
    // Today's reservations (ready for Guard verification & Admin no-show release demo)
    {
      id: 'bk-today-1',
      user_id: '10000000-0000-0000-0000-000000000012',
      slot_id: 2,
      booking_date: today,
      bike_number: 'TN-07-CX-4419',
      qr_token: generateQrToken(today, 2, 'STU-2026-002', 'TN-07-CX-4419'),
      status: 'arrived',
      arrived_at: new Date(now.getTime() - 1000 * 60 * 42).toISOString(),
      verified_by: '10000000-0000-0000-0000-000000000002',
      created_at: createdAt,
    },
    {
      id: 'bk-today-2',
      user_id: '10000000-0000-0000-0000-000000000013',
      slot_id: 3,
      booking_date: today,
      bike_number: 'KA-01-MN-8821',
      qr_token: generateQrToken(today, 3, 'STU-2026-003', 'KA-01-MN-8821'),
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: createdAt,
    },
    {
      id: 'bk-today-3',
      user_id: '10000000-0000-0000-0000-000000000014',
      slot_id: 5,
      booking_date: today,
      bike_number: 'TN-10-RT-3105',
      qr_token: generateQrToken(today, 5, 'STU-2026-004', 'TN-10-RT-3105'),
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: createdAt,
    },
    // Tomorrow's reservations (STU-2026-001 has no booking yet so demo user can book immediately!)
    {
      id: 'bk-tmrw-1',
      user_id: '10000000-0000-0000-0000-000000000012',
      slot_id: 2,
      booking_date: tomorrow,
      bike_number: 'TN-07-CX-4419',
      qr_token: generateQrToken(tomorrow, 2, 'STU-2026-002', 'TN-07-CX-4419'),
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: now.toISOString(),
    },
    {
      id: 'bk-tmrw-2',
      user_id: '10000000-0000-0000-0000-000000000013',
      slot_id: 4,
      booking_date: tomorrow,
      bike_number: 'KA-01-MN-8821',
      qr_token: generateQrToken(tomorrow, 4, 'STU-2026-003', 'KA-01-MN-8821'),
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: now.toISOString(),
    },
    {
      id: 'bk-tmrw-3',
      user_id: '10000000-0000-0000-0000-000000000015',
      slot_id: 9,
      booking_date: tomorrow,
      bike_number: 'TN-09-PQ-7720',
      qr_token: generateQrToken(tomorrow, 9, 'STU-2026-005', 'TN-09-PQ-7720'),
      status: 'booked',
      arrived_at: null,
      verified_by: null,
      created_at: now.toISOString(),
    },
  ];

  const reports: OccupiedReport[] = [
    {
      id: 'rep-1',
      booking_id: 'bk-today-2',
      slot_id: 3,
      reported_by: '10000000-0000-0000-0000-000000000013',
      booking_date: today,
      offender_bike_number: 'TN-09-ZZ-9911',
      notes: 'Red commuter bike parked inside bay B-03 without a reservation.',
      status: 'open',
      resolution_action: null,
      fine_amount: null,
      reassigned_slot_id: null,
      resolved_by: null,
      resolved_at: null,
      created_at: new Date(now.getTime() - 1000 * 60 * 18).toISOString(),
    },
  ];

  const warnings: WarningRecord[] = [
    {
      id: 'warn-seed-1',
      user_id: '10000000-0000-0000-0000-000000000015',
      booking_id: null,
      reason: 'No-show after 09:30 cutoff. Reserved bay B-12 was auto-released.',
      warning_date: new Date(now.getTime() - 1000 * 60 * 60 * 48).toISOString().slice(0, 10),
      penalty_status: 'warning_only',
      penalty_note: null,
      decided_by: null,
      created_at: new Date(now.getTime() - 1000 * 60 * 60 * 48).toISOString(),
    },
  ];

  const settings: ParkingSettings = {
    id: 1,
    total_slots: 20,
    no_show_release_time: '09:30',
    booking_open_hour: 0,
    campus_name: 'Northgate Engineering College',
    updated_at: now.toISOString(),
  };

  return {
    version: 1,
    accounts,
    slots,
    bookings,
    reports,
    warnings,
    settings,
    blockedDates: [],
  };
}

export function loadMockDb(): MockDatabaseState {
  if (typeof window === 'undefined') {
    return buildInitialMockState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = buildInitialMockState();
      saveMockDb(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as MockDatabaseState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.slots)) {
      const fresh = buildInitialMockState();
      saveMockDb(fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = buildInitialMockState();
    saveMockDb(fresh);
    return fresh;
  }
}

export function saveMockDb(state: MockDatabaseState): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetMockDb(): MockDatabaseState {
  const fresh = buildInitialMockState();
  saveMockDb(fresh);
  return fresh;
}
