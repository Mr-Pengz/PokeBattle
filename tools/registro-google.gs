// Da incollare in un foglio Google: Estensioni > Apps Script. Istruzioni nel README.
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName('Accessi') || ss.insertSheet('Accessi');
    if (sh.getLastRow() === 0) { sh.appendRow(d.head); sh.setFrozenRows(1); }
    sh.getRange(sh.getLastRow() + 1, 1, d.rows.length, d.head.length).setNumberFormat('@').setValues(d.rows);
    return ContentService.createTextOutput('ok');
  } finally { lock.releaseLock(); }
}
