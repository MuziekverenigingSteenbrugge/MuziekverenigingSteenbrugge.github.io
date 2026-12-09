//
// Column filter on the attendance sheet, for the secretary, in the row above the titles:
//   1 column after the last activity        filter text: only columns whose title contains it
//   the cell next to it                     checkbox: hide closed activities (J in the closed row)
// No text and no tick = every activity column visible.
// Both cells are found from the last activity, so inserting columns or rows never breaks them.
//
// Row filter on the members, in the filter row of the settings (B6:C6), above every member column
// (email, instrument, names: every column left of the first activity): only members whose cell in that
// column contains the text. All cells empty = every member visible.
//
// Both run from the installable trigger onFilterEdit (installFilterTriggers); the column filter also by hand via onChange.
//
// Visibility is decided in memory first and the sheet only changes in blocks of neighbours:
// hiding or showing one column or row at a time forces Sheets to redo the layout each time and took seconds.
//

// installable edit trigger: only reacts to the filter controls and the closed row
function onFilterEdit(e) {
  if (!e || !e.range || e.range.getSheet().getName() !== aanwezighedenSheet.getName()) return;
  if (isFilterControl(e.range)) applyColumnFilter();
  if (isMemberFilterControl(e.range)) applyMemberFilter();
}

function overlaps(range, row, col, numRows, numCols) {
  return range.getRow() <= row + numRows - 1 && range.getRow() + range.getNumRows() - 1 >= row &&
    range.getColumn() <= col + numCols - 1 && range.getColumn() + range.getNumColumns() - 1 >= col;
}

function isFilterControl(range) {
  return overlaps(range, setting.headerRow - 1, setting.endHeaderColAbs + 1, 1, 2)
    || overlaps(range, setting.disabledEventsRow, setting.startDisabledEventsCol, 1, setting.endDisabledEventsColRel);
}

function isMemberFilterControl(range) {
  const count = setting.startHeaderCol - setting.startFilterCol;
  return count > 0 && overlaps(range, setting.filterRow, setting.startFilterCol, 1, count);
}

// run once from the editor: the filter on every change; replaces its own trigger and the old onChange one
function installFilterTriggers() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => ['onFilterEdit', 'onChange'].indexOf(trigger.getHandlerFunction()) !== -1)
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('onFilterEdit').forSpreadsheet(setting.ss).onEdit().create();
}

// kept under the old name: an existing trigger or a button in the sheet may still call it
function onChange() {
  applyColumnFilter();
}

function applyColumnFilter() {
  const sheet = aanwezighedenSheet;
  const first = setting.startHeaderCol;
  const count = setting.endHeaderColRel;
  if (count < 1) return;

  const visible = columnVisibility();
  // one call to show everything, then one call per block of hidden neighbours
  sheet.showColumns(first, count);
  let i = 0;
  while (i < count) {
    if (visible[i]) { i++; continue; }
    const start = i;
    while (i < count && !visible[i]) i++;
    sheet.hideColumns(first + start, i - start);
  }
}

// per activity column: true = visible
function columnVisibility() {
  const sheet = aanwezighedenSheet;
  const count = setting.endHeaderColRel;
  const [filterText, hideClosed] = sheet.getRange(setting.headerRow - 1, setting.endHeaderColAbs + 1, 1, 2).getValues()[0];
  const titles = sheet.getRange(setting.headerRow, setting.startHeaderCol, 1, count).getValues()[0];
  const closed = sheet.getRange(setting.disabledEventsRow, setting.startDisabledEventsCol, 1, count).getValues()[0];
  const wanted = String(filterText).trim().toLowerCase();

  return titles.map((title, i) =>
    String(title).toLowerCase().includes(wanted) && !(isChecked(hideClosed) && String(closed[i]).trim().toUpperCase() === 'J'));
}

// old names, in case a button in the sheet is assigned to them
function filterEvenementen() { applyColumnFilter(); }
function checkboxHidePastEvents() { applyColumnFilter(); }
function unfilterEvenementen() {
  if (setting.endHeaderColRel > 0) aanwezighedenSheet.showColumns(setting.startHeaderCol, setting.endHeaderColRel);
}

//
// row filter on the members: the filter row above the member columns, see the top of this file
//
function applyMemberFilter() {
  const sheet = aanwezighedenSheet;
  const first = setting.startEmailRow;
  const count = setting.endEmailRowRel;
  const columns = setting.startHeaderCol - setting.startFilterCol;
  if (count < 1 || columns < 1) return;

  const wanted = sheet.getRange(setting.filterRow, setting.startFilterCol, 1, columns).getValues()[0]
    .map(value => String(value).trim().toLowerCase());
  const members = sheet.getRange(first, setting.startFilterCol, count, columns).getValues();
  const visible = members.map(member => member.every((value, c) => String(value).toLowerCase().includes(wanted[c])));

  // one call to show everything, then one call per block of hidden neighbours
  sheet.showRows(first, count);
  let i = 0;
  while (i < count) {
    if (visible[i]) { i++; continue; }
    const start = i;
    while (i < count && !visible[i]) i++;
    sheet.hideRows(first + start, i - start);
  }
}

// old name, in case a button in the sheet is assigned to it
function filterMuzikanten() { applyMemberFilter(); }
