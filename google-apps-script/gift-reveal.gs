/**
 * Web app: validate passcode and email the gift link via Gmail.
 * Deploy via google-apps-script/README.md
 * Never returns the gift URL in JSON responses.
 */
var DEFAULT_SUBJECT = 'Your gift: 5 Months of Gemini';
var RATE_LIMIT_SECONDS = 60;

function doGet(e) {
  e = e || { parameter: {} };
  var auth = authorize_(e.parameter);
  if (!auth.ok) {
    return respond_(auth, e.parameter.callback);
  }

  if (e.parameter.validate === '1') {
    return respond_({ ok: true }, e.parameter.callback);
  }

  if (e.parameter.diag === '1') {
    return respond_(diagnose_(e.parameter), e.parameter.callback);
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

function isHttpUrl_(value) {
  return /^https?:\/\/\S+$/i.test(String(value || '').trim());
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readGiftUrl_() {
  var props = PropertiesService.getScriptProperties();
  var fromUrl = String(props.getProperty('GIFT_URL') || '').trim().replace(/^["']|["']$/g, '');
  if (isHttpUrl_(fromUrl)) {
    return { url: fromUrl };
  }

  var fromCode = String(props.getProperty('GIFT_CODE') || '').trim().replace(/^["']|["']$/g, '');
  if (isHttpUrl_(fromCode)) {
    return { url: fromCode };
  }

  var spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    return { error: 'misconfigured', message: 'Set GIFT_URL in Script Properties' };
  }

  var sheetName = props.getProperty('SHEET_NAME') || 'Gift';
  var urlCell = props.getProperty('CELL') || 'A1';
  var ss = SpreadsheetApp.openById(spreadsheetId);
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    return { error: 'misconfigured', message: 'Sheet not found: ' + sheetName };
  }

  var url = String(sheet.getRange(urlCell).getDisplayValue() || '').trim();
  if (!isHttpUrl_(url)) {
    return { error: 'misconfigured', message: 'Set GIFT_URL in Script Properties (must be an https:// link)' };
  }
  return { url: url };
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

  var rateKey = 'gift_send_v2_' + recipient.toLowerCase() + '_' + String(params.passcode || 'anon');
  var cache = CacheService.getScriptCache();
  if (cache.get(rateKey)) {
    return { error: 'rate_limited', message: 'Please wait a minute before requesting another email.' };
  }

  var urlResult = readGiftUrl_();
  if (urlResult.error) {
    return urlResult;
  }

  var subject = String(props.getProperty('EMAIL_SUBJECT') || '').trim() || DEFAULT_SUBJECT;
  var body =
    'Hi!\n\n' +
    'Here is your gift: 5 months of Gemini.\n\n' +
    urlResult.url +
    '\n\nOpen that link to claim it.\n\n' +
    'Love,\n' +
    'The Sosas';

  var safeUrl = escapeHtml_(urlResult.url);
  var htmlBody =
    '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; color: #1f2a24; line-height: 1.6; max-width: 520px;">' +
    '<p>Hi!</p>' +
    '<p>Here is your gift: <strong>5 months of Gemini</strong>.</p>' +
    '<p style="margin: 24px 0;">' +
    '<a href="' + safeUrl + '" style="display: inline-block; background: #1f6b45; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 999px; font-weight: 600;">Claim your 5 months of Gemini</a>' +
    '</p>' +
    '<p style="font-size: 13px; color: #526158;">Or open this link directly:<br><a href="' + safeUrl + '">' + safeUrl + '</a></p>' +
    '<p>Love,<br>The Sosas</p>' +
    '</div>';

  try {
    GmailApp.sendEmail(recipient, subject, body, { htmlBody: htmlBody });
  } catch (err) {
    return { error: 'send_failed', message: 'Could not send email. Try again later.' };
  }

  cache.put(rateKey, '1', RATE_LIMIT_SECONDS);
  return { ok: true, sent: true };
}

function maskEmail_(email) {
  var s = String(email || '').trim();
  var at = s.indexOf('@');
  if (at <= 0) return s ? '(invalid)' : '';
  return s.charAt(0) + '***@' + s.slice(at + 1);
}

function diagnose_(params) {
  var props = PropertiesService.getScriptProperties();
  var rawUrl = String(props.getProperty('GIFT_URL') || '').trim().replace(/^["']|["']$/g, '');
  var rawCode = String(props.getProperty('GIFT_CODE') || '').trim().replace(/^["']|["']$/g, '');
  var propRecipient = String(props.getProperty('RECIPIENT_EMAIL') || '').trim();
  var recipient = readRecipient_();
  var urlResult = readGiftUrl_();
  var customSubject = String(props.getProperty('EMAIL_SUBJECT') || '').trim();
  var rateKey = 'gift_send_v2_' + recipient.toLowerCase() + '_' + String((params && params.passcode) || 'anon');
  var cache = CacheService.getScriptCache();
  return {
    ok: true,
    hasGiftUrlProp: Boolean(rawUrl),
    giftUrlPropValid: isHttpUrl_(rawUrl),
    hasGiftCodeProp: Boolean(rawCode),
    giftCodePropValid: isHttpUrl_(rawCode),
    giftUrlResolved: !urlResult.error,
    giftUrlError: urlResult.error ? urlResult.message : null,
    hasSpreadsheetId: Boolean(props.getProperty('SPREADSHEET_ID')),
    recipientSource: propRecipient ? 'property' : recipient ? 'sheet' : 'none',
    recipientMasked: maskEmail_(recipient),
    hasCustomSubject: Boolean(customSubject),
    customSubjectMentions6: /6\s*month|six\s*month/i.test(customSubject),
    rateLimited: Boolean(cache.get(rateKey)),
  };
}

function respond_(obj, callback) {
  var safe = Object.assign({}, obj);
  delete safe.code;
  delete safe.url;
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
