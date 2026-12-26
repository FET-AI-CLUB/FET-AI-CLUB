import * as XLSX from 'xlsx';
import type { AttendanceRecord, ClubSession } from '../services/clubDataService';

export interface BuiltExcelExport {
  filename: string;
  mimeType: string;
  base64: string;
  bytes: Uint8Array;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function buildSessionAttendanceExcel(
  session: ClubSession,
  attendees: AttendanceRecord[]
): BuiltExcelExport {
  const ordered = [...attendees].sort(
    (a, b) => new Date(a.checkedInAt).getTime() - new Date(b.checkedInAt).getTime()
  );

  const exportedAt = new Date().toLocaleString();
  const rows: (string | number)[][] = [
    ['FET Artificial Intelligence Club — Session Attendance'],
    ['Session Title', session.title],
    ['Schedule', session.dateLabel],
    ['Location', session.location],
    ['Session Code', session.qrToken],
    ['Check-in Status', session.active ? 'Open' : 'Closed'],
    ['Total Present', ordered.length],
    ['Exported At', exportedAt],
    [],
    [
      '#',
      'Full Name',
      'Email',
      'WhatsApp',
      'Department',
      'Year of Study',
      'Track Interest',
      'Checked In At',
    ],
  ];

  ordered.forEach((rec, idx) => {
    rows.push([
      idx + 1,
      rec.memberName || 'Member',
      rec.memberEmail || '',
      rec.memberWhatsapp || '',
      rec.memberDepartment || '',
      rec.memberYear || '',
      rec.memberTrack || '',
      new Date(rec.checkedInAt).toLocaleString(),
    ]);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 28 },
    { wch: 18 },
    { wch: 26 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');

  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const bytes = new Uint8Array(out);

  const safeSlug =
    session.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'session';
  const dateStamp = new Date().toISOString().slice(0, 10);

  return {
    filename: `FET-AI-Attendance_${safeSlug}_${dateStamp}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    base64: uint8ToBase64(bytes),
    bytes,
  };
}

export function triggerExcelDownload(filename: string, bytes: Uint8Array): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
