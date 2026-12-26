/**
 * Google Apps Script — Save FET AI Club Session Attendance Excel Files to Google Drive
 *
 * Folder: "Session Attendance 2026-2027"
 * Folder ID: 1SicJs4uOgwVPpmBg1AlAKgqtIz6uLFYy
 *
 * Setup (under the Google account that owns the folder, e.g. /u/8/):
 * 1. Go to https://script.google.com -> New project.
 * 2. Paste this file, replace DRIVE_WEBHOOK_SECRET value with your own random passphrase
 *    (or leave empty '' if you only rely on the secret URL, though matching secret is safer).
 * 3. Click Deploy -> New deployment -> Select type: "Web app".
 *    - Execute as: "Me"
 *    - Who has access: "Anyone"
 * 4. Authorize Drive access when prompted, then copy the Web app URL (ends in /exec).
 * 5. Save that URL as secret `GOOGLE_APPS_SCRIPT_DRIVE_URL` in Supabase Edge Functions Secrets
 *    (and `DRIVE_WEBHOOK_SECRET` if you set one below).
 */

var FOLDER_ID = '1SicJs4uOgwVPpmBg1AlAKgqtIz6uLFYy';
var EXPECTED_SECRET = ''; // Optional: set a secret string & match DRIVE_WEBHOOK_SECRET in Supabase

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');

    if (EXPECTED_SECRET && payload.secret !== EXPECTED_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, message: 'Unauthorized Drive webhook secret.' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var folderId = payload.folderId || FOLDER_ID;
    var filename = payload.filename || ('FET-AI-Attendance_' + new Date().toISOString().slice(0, 10) + '.xlsx');
    var mimeType =
      payload.mimeType ||
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    var bytes = Utilities.base64Decode(payload.base64 || '');
    var blob = Utilities.newBlob(bytes, mimeType, filename);

    var folder = DriveApp.getFolderById(folderId);
    var file = folder.createFile(blob);

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        fileId: file.getId(),
        fileName: file.getName(),
        fileUrl: file.getUrl(),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, message: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
