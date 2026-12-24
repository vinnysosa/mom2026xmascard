/**
 * Web app: GET gift metadata + code from a Google Sheet.
 * Deploy via google-apps-script/README.md
 */
var DEFAULT_TITLE = '3 Months of Gemini Pro';
var DEFAULT_REDEEM_URL = 'https://play.google.com/redeem';
var DEFAULT_HELPER =
  'Redeem to your Google Play balance to apply toward your Google AI Pro / Google One plan.';

function doGet(e) {
  e = e || { parameter: {} };
  var auth = authorize_(e.parameter);
  if (!auth.ok) {
    return respond_(auth, e.parameter.callback);
  }

  if (e.parameter.validate === '1') {
    return respond_({ ok: true }, e.parameter.callback);
  }

  var payload = readGiftPayload_();
  if (payload.error) {
    return respond_(payload, e.parameter.callback);
  }
  return respond_(payload, e.parameter.callback);
}

function authorize_(params) {
  params = params || {};
  var props = PropertiesService.getScriptProperties();
  var sharedSecret = props.getProperty('SHARED_SECRET');
  var passcode = props.getProperty('PASSCODE');

  if (sharedSecret) {
    if (params.secret !== sharedSecret) {
      return { error: 'unauthorized' };
    }
    if (params.passcode != null && params.passcode !== '' && passcode) {
      if (String(params.passcode) !== String(passcode)) {
        return { error: 'unauthorized' };
      }
    }
    return { ok: true };
  }

  if (!passcode || String(params.passcode) !== String(passcode)) {
    return { error: 'unauthorized' };
  }
  return { ok: true };
}

function readGiftPayload_() {
  var props = PropertiesService.getScriptProperties();
  var spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    return { error: 'misconfigured', message: 'SPREADSHEET_ID not set' };
  }

  var sheetName = props.getProperty('SHEET_NAME') || 'Gift';
  var codeCell = props.getProperty('CELL') || 'A1';

  var ss = SpreadsheetApp.openById(spreadsheetId);
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    return { error: 'misconfigured', message: 'Sheet not found: ' + sheetName };
  }

  var code = String(sheet.getRange(codeCell).getDisplayValue() || '').trim();
  if (!code) {
    return { error: 'empty', message: 'Gift code cell is empty' };
  }

  var title = trimOr_(sheet.getRange('B1').getDisplayValue(), DEFAULT_TITLE);
  var redeemUrl = trimOr_(sheet.getRange('C1').getDisplayValue(), DEFAULT_REDEEM_URL);
  var helperNote = trimOr_(sheet.getRange('D1').getDisplayValue(), DEFAULT_HELPER);

  return {
    code: code,
    title: title,
    redeemUrl: redeemUrl,
    helperNote: helperNote,
  };
}

function trimOr_(value, fallback) {
  var t = String(value || '').trim();
  return t || fallback;
}

function respond_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback) {
    var safeName = String(callback).replace(/[^\w$.]/g, '');
    if (!safeName) {
      safeName = 'callback';
    }
    return ContentService.createTextOutput(safeName + '(' + json + ')').setMimeType(
      ContentService.MimeType.JAVASCRIPT
    );
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}