export type UserRole = 'student' | 'guard' | 'admin';

export interface Profile {
  id: string;
  student_id: string;
  full_name: string;
  role: UserRole;
  bike_number: string | null;
  department: string;
  created_at: string;
}

export interface Slot {
  id: number;
  slot_number: number;
  label: string;
  zone: string;
  is_active: boolean;
}

export type BookingStatus = 'booked' | 'arrived' | 'released' | 'no_show' | 'reassigned';

export interface Booking {
  id: string;
  user_id: string;
  slot_id: number;
  booking_date: string; // YYYY-MM-DD
  bike_number: string;
  qr_token: string;
  status: BookingStatus;
  arrived_at: string | null;
  verified_by: string | null;
  created_at: string;
}

export interface BookingWithDetails extends Booking {
  student_name: string;
  student_id_code: string;
  slot_label: string;
  slot_number: number;
  slot_zone: string;
}

export type ReportStatus = 'open' | 'resolved';
export type ReportResolutionAction =
  | 'reassigned_only'
  | 'fined_offender'
  | 'reported_to_college'
  | 'dismissed';

export interface OccupiedReport {
  id: string;
  booking_id: string;
  slot_id: number;
  reported_by: string;
  booking_date: string;
  offender_bike_number: string | null;
  notes: string;
  status: ReportStatus;
  resolution_action: ReportResolutionAction | null;
  fine_amount: number | null;
  reassigned_slot_id: number | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface OccupiedReportWithDetails extends OccupiedReport {
  reporter_name: string;
  reporter_student_id: string;
  slot_label: string;
  reassigned_slot_label: string | null;
}

export type WarningPenaltyStatus =
  | 'warning_only'
  | 'fine_issued'
  | 'suspended_3_days'
  | 'reported_to_college';

export interface WarningRecord {
  id: string;
  user_id: string;
  booking_id: string | null;
  reason: string;
  warning_date: string;
  penalty_status: WarningPenaltyStatus;
  penalty_note: string | null;
  decided_by: string | null;
  created_at: string;
}

export interface WarningWithDetails extends WarningRecord {
  student_name: string;
  student_id_code: string;
  bike_number: string | null;
}

export interface ParkingSettings {
  id: number;
  total_slots: number;
  no_show_release_time: string; // HH:MM (24h), e.g. "09:30"
  booking_open_hour: number; // e.g. 18 (6:00 PM) or 0 (anytime for tomorrow)
  campus_name: string;
  updated_at: string;
}

export interface BlockedDate {
  id: string;
  blocked_date: string; // YYYY-MM-DD
  reason: string;
  created_by: string;
  created_at: string;
}
