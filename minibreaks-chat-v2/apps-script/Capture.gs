/**
 * MiniBreaks chat enquiries: the receiver for the "leave your number" form.
 *
 * This is a Google Apps Script web app. It is free and needs no server, and
 * the whole thing is one file that anyone with access to the Google account
 * can open, read and edit at script.google.com. Nothing else is needed.
 *
 * WHAT IT DOES
 *   Receives a POST from the widget with a JSON body:
 *       { "name": "...", "phone": "...", "question": "..." }
 *   Emails those details to every address in NOTIFY_EMAILS. If SHEET_ID is
 *   set, it also appends a row to that sheet first, so there is a list to work
 *   through.
 *
 * TWO WAYS TO USE IT (pick one)
 *   1. Email only, nothing stored. Leave SHEET_ID empty. The enquiry exists
 *      only as the email, so the addresses in NOTIFY_EMAILS must be mailboxes
 *      someone watches.
 *   2. Sheet plus email. Put the sheet's ID in SHEET_ID. The sheet is the
 *      record; the email is the alert. The sheet should live in the same
 *      Google account as this script.
 *
 * HOW TO DEPLOY (about five minutes, in the browser, no cost)
 *   1. Sign in to the Google account that will own this.
 *   2. script.google.com -> New project. Rename it "MiniBreaks chat enquiries".
 *   3. Replace the contents of Code.gs with this file. Set SHEET_ID and
 *      NOTIFY_EMAILS below. Save.
 *   4. Deploy -> New deployment -> gear icon -> Web app.
 *        Description: MiniBreaks chat enquiries
 *        Execute as: Me
 *        Who has access: Anyone
 *      Deploy, then Authorize access. Google shows "Google hasn't verified
 *      this app" because it is a private script: Advanced -> Go to <project>
 *      (unsafe) -> Allow. That is the normal path for your own script.
 *   5. Copy the Web app URL (it ends in /exec) and paste it into
 *      CAPTURE_ENDPOINT at the top of mkbot-widget.js in this repo.
 *   6. Run the test() function once from the editor (Run -> test). It posts a
 *      fake enquiry through the same code path, so you can confirm the email
 *      and the sheet row before a real guest does.
 *
 * AFTER ANY EDIT to this file: Deploy -> Manage deployments -> edit (pencil)
 * -> Version: New version -> Deploy. The URL stays the same.
 *
 * LIMITS
 *   Free Google accounts can send 100 emails a day from Apps Script; Workspace
 *   accounts 1,500. A chat widget will not come close. If the quota is hit,
 *   the script returns ok:false and the widget tells the guest to use WhatsApp.
 */

/* ---- settings ---------------------------------------------------------- */

// Leave empty for email only. Otherwise the ID from the sheet's URL:
// docs.google.com/spreadsheets/d/<THIS PART>/edit
var SHEET_ID = '';
var SHEET_TAB = 'Enquiries';

// Every enquiry goes to all of these, one message each, so a bounce on one
// address is visible instead of hiding behind a successful send to another.
// Add, remove or change an address here; nothing else needs editing.
// Keep this to operations2@ unless Prem says otherwise.
var NOTIFY_EMAILS = [
  'operations2@minibreaks.in'
];

/* ---- the endpoint ------------------------------------------------------ */

function doPost(e) {
  var out = { ok: false };
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    var body = {};
    try { body = JSON.parse(raw); } catch (parseErr) { body = {}; }

    var name = tidy(body.name, 60);
    var phone = tidy(body.phone, 24).replace(/[^\d+]/g, '');
    var question = tidy(body.question, 600);
    var digits = phone.replace(/\D/g, '');

    // The widget checks this too; the endpoint checks it again because a
    // browser check is not a guarantee.
    if (digits.length < 10 || digits.length > 13) {
      return json({ ok: false, error: 'phone' });
    }

    var stored = false;
    if (SHEET_ID) {
      var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_TAB);
      if (!sheet) {
        sheet = SpreadsheetApp.openById(SHEET_ID).insertSheet(SHEET_TAB);
      }
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(['Received (IST)', 'Name', 'Phone', 'Question', 'Replied']);
      }
      sheet.appendRow([new Date(), name, phone, question, '']);
      stored = true;
    }

    var sent = [];
    NOTIFY_EMAILS.forEach(function (address) {
      try {
        MailApp.sendEmail({
          to: address,
          subject: 'Chat enquiry: ' + (name || 'guest') + ' ' + phone,
          body: [
            'A guest used the MiniBreaks chat and asked something the bot could not answer.',
            '',
            'Name: ' + (name || '(not given)'),
            'Phone: ' + phone,
            'Question: ' + question,
            '',
            'Received: ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, HH:mm') + ' IST',
            SHEET_ID ? 'Row added to the enquiry sheet.' : 'Nothing was stored: this is the only record.'
          ].join('\n')
        });
        sent.push({ to: address, ok: true });
      } catch (mailErr) {
        sent.push({ to: address, ok: false, error: String(mailErr && mailErr.message || mailErr) });
      }
    });
    out.mail = sent;
    // If the row landed, the enquiry is not lost even when every mail fails.
    out.ok = stored || sent.some(function (r) { return r.ok; });
  } catch (err) {
    out.ok = false;
    out.error = String(err && err.message || err);
  }
  return json(out);
}

// A plain GET is a health check, so the URL can be opened in a browser.
function doGet() {
  return json({ ok: true, service: 'minibreaks-chat-capture', stores: !!SHEET_ID, sendsTo: NOTIFY_EMAILS });
}

/* ---- helpers ----------------------------------------------------------- */

function tidy(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Run this once from the editor after deploying, to prove the whole path
 * works. It sends a test enquiry marked as a test to NOTIFY_EMAIL.
 */
function test() {
  var res = doPost({
    postData: {
      contents: JSON.stringify({
        name: 'Test enquiry',
        phone: '+91 90000 00000',
        question: 'Is this the test enquiry from the chat widget setup?'
      })
    }
  });
  Logger.log(res.getContent());
}
