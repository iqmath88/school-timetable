import { summarize, sectionSummary } from './attendance-tools.mjs';

// Compatibility boundary: existing student affairs uses camelCase and null for daily attendance.
export function normalizeAttendance(row) {
  const period = row.period == null ? 0 : Number(row.period);
  const attendance_date = row.attendance_date ?? row.date;
  const student_id = row.student_id ?? row.studentId;
  if (!student_id || !/^\d{4}-\d{2}-\d{2}$/.test(attendance_date ?? '') ||
      !Number.isInteger(period) || period < 0 || period > 12 ||
      !['present','absent','excused','late'].includes(row.status)) throw new Error('Invalid attendance record');
  const date = new Date(attendance_date + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== attendance_date) throw new Error('Invalid attendance date');
  return {...row, student_id, attendance_date, period};
}
export function unifiedStudentSummary(studentId, records) {
  return summarize(records.map(normalizeAttendance).filter(row => row.student_id === studentId));
}
export function unifiedSectionSummary(students, records, warnings = []) {
  return sectionSummary(students, records.map(normalizeAttendance), warnings);
}
