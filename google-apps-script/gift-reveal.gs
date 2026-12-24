/**
 * Web app: validate passcode and email the Play gift code via Gmail.
 * Deploy via google-apps-script/README.md
 * Never returns the redeem code in JSON responses.
 */
var DEFAULT_SUBJECT = 'Your gift: 6 months of Google Gemini Pro';
var RATE_LIMIT_SECONDS = 3600;

function doGet(e) {
  e = e || { parameter: {} };
  var auth = authorize_(e.parameter);
  if (!auth.ok) {
    return respond_(auth, e.parameter.callback);
  }

  if (e.parameter.validate === '1') {
    return respond_({ ok: true }, e.parameter.callback);
  }

  if (e.parameter.send === '1') {
    var sendResult = sendGiftEmail_(e.parameter);
    return respond_(sendResult, e.parameter.callback);
  }

  return respond_({ error: 'bad_request', message: 'Use validate=1 or send=1' }, e.parameter.callback);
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

function readGiftCode_() {
  var props = PropertiesService.getScriptProperties();
  var fromProperty = String(props.getProperty('GIFT_CODE') || '').trim();
  if (fromProperty) {
    return { code: fromProperty };
  }

  var spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    return { error: 'misconfigured', message: 'Set GIFT_CODE or SPREADSHEET_ID' };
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
    return { error: 'empty', message: 'Gift code is empty' };
  }
  return { code: code };
}

function readRecipient_() {
  var props = PropertiesService.getScriptProperties();
  var fromProperty = String(props.getProperty('RECIPIENT_EMAIL') || '').trim();
  if (fromProperty) {
    return fromProperty;
  }

  var spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    return '';
  }

  var sheetName = props.getProperty('SHEET_NAME') || 'Gift';
  var ss = SpreadsheetApp.openById(spreadsheetId);
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    return '';
  }

  return String(sheet.getRange('B1').getDisplayValue() || '').trim();
}

function sendGiftEmail_(params) {
  var props = PropertiesService.getScriptProperties();
  var recipient = readRecipient_();
  if (!recipient) {
    return { error: 'misconfigured', message: 'Set RECIPIENT_EMAIL or Gift!B1' };
  }

  var rateKey = 'gift_send_' + String(params.passcode || 'anon');
  var cache = CacheService.getScriptCache();
  if (cache.get(rateKey)) {
    return { error: 'rate_limited', message: 'Please wait before requesting another email.' };
  }

  var codeResult = readGiftCode_();
  if (codeResult.error) {
    return codeResult;
  }

  var subject = String(props.getProperty('EMAIL_SUBJECT') || '').trim() || DEFAULT_SUBJECT;
  var body =
    'Hi!\n\n' +
    'Here is your Google Play gift card code for 6 months of Google Gemini Pro:\n\n' +
    codeResult.code +
    '\n\nRedeem it at https://play.google.com/redeem\n' +
    'Apply the balance toward your Google AI Pro / Google One plan.\n\n' +
    'Love,\n' +
    'The Sosas';

  try {
    GmailApp.sendEmail(recipient, subject, body);
  } catch (err) {
    return { error: 'send_failed', message: 'Could not send email. Try again later.' };
  }

  cache.put(rateKey, '1', RATE_LIMIT_SECONDS);
  return { ok: true, sent: true };
}

function respond_(obj, callback) {
  var safe = Object.assign({}, obj);
  delete safe.code;
  var json = JSON.stringify(safe);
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