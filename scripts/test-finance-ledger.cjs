const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('correct-source.html', 'utf8');
const start = source.indexOf('// Nasaq Finance v1');
const end = source.indexOf('</script>', start);
assert(start >= 0 && end > start, 'Finance module must be embedded in the app source');
const financeCode = source.slice(start, end);

const elements = new Map();
const storage = { value: '', fail: false, setItem(_key, value) { if (this.fail) throw new Error('quota'); this.value = value; }, getItem() { return null; } };
const state = { toasts: [], printCalls: 0, backups: 0, profileRenders: 0 };
const document = {
  getElementById(id) { return elements.get(id) || null; },
  addEventListener() {},
  body: { appendChild() {} }
};
const ctx = {
  clinicDB: { patients: [], expenses: [] },
  DB_KEY: 'test-db',
  localStorage: storage,
  saveAutomaticBackup: async () => { state.backups++; return true; },
  showToast: (message, type) => state.toasts.push({ message, type }),
  escapeReportHtml: value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  document,
  userProfile: {},
  getUserDisplayTitle: () => 'أخصائي التغذية',
  printNutriAssistPDF: () => { state.printCalls++; return true; },
  renderProfileView: () => { state.profileRenders++; },
  renderNasaqFinanceDashboard: () => {},
  console,
};
vm.createContext(ctx);
vm.runInContext(financeCode, ctx, { timeout: 3000 });

const patient = { id: 'P-001', name: 'مريض اختبار', phone: '700000000', billing: { totalFee: 1000, paidAmount: 250, currency: 'YER' } };
ctx.nasaqFinanceEnsureLedger(patient);
assert.equal(patient.billing.entries.length, 2, 'Legacy billing must migrate to charge and payment entries');
assert.equal(ctx.nasaqFinanceBalance(patient).balance, 750, 'Legacy balance must be preserved');
patient.billing.entries.push({ id: 'D-1', type: 'discount', amount: 100, currency: 'YER', date: '2026-12-12' });
patient.billing.entries.push({ id: 'P-OLD', type: 'payment', amount: 200, currency: 'YER', date: '2026-12-12' });
ctx.nasaqFinanceEnsureLedger(patient);
assert.equal(ctx.nasaqFinanceBalance(patient).balance, 450, 'Discount and partial payment must calculate correctly');
assert.equal(ctx.nasaqFinanceRunningEntries(patient).at(-1).runningBalance, 450, 'Running balance should reconcile after each ledger movement');

ctx.clinicDB.patients.push(patient);
const ledgerHost = { innerHTML: '' };
const reportArea = { innerHTML: '' };
const values = {
  'p-finance-ledger-content': ledgerHost,
  'print-area': reportArea,
  'nasaq-finance-period': { value: '2026-12' },
  'nasaq-finance-recent': { innerHTML: '' },
  'nasaq-finance-income': { textContent: '' },
  'nasaq-finance-expenses': { textContent: '' },
  'nasaq-finance-net': { textContent: '' },
  'nasaq-finance-fees': { textContent: '' },
  'nasaq-finance-discounts': { textContent: '' },
  'nasaq-finance-receivables': { textContent: '' },
  'nasaq-expense-title': { value: 'مواصلات' },
  'nasaq-expense-amount': { value: '30' },
  'nasaq-expense-currency': { value: 'YER' },
  'nasaq-expense-date': { value: '2026-12-12' },
  'nasaq-expense-note': { value: 'اختبار مصروف' },
  'nasaq-finance-entry-overlay': { remove() {} },
};
document.getElementById = id => values[id] || null;

ctx.renderNasaqPatientLedger(patient);
assert.match(ledgerHost.innerHTML, /إجمالي الأتعاب|450/, 'Patient ledger should render its totals');
assert.match(ledgerHost.innerHTML, /الرصيد بعد الحركة/, 'Patient ledger should show running balance per movement');

function setEntry(type, amount, currency = 'YER') {
  values['nasaq-ledger-type'] = { value: type };
  values['nasaq-ledger-amount'] = { value: String(amount) };
  values['nasaq-ledger-date'] = { value: '2026-12-12' };
  values['nasaq-ledger-currency'] = { value: currency };
  values['nasaq-ledger-method'] = { value: 'نقداً' };
  values['nasaq-ledger-note'] = { value: 'اختبار' };
}
const countBeforeDiscount = patient.billing.entries.length;
setEntry('discount', 901);
ctx.saveNasaqLedgerEntry({ preventDefault() {} }, patient.id);
assert.equal(patient.billing.entries.length, countBeforeDiscount, 'Discount above remaining fee must be rejected');
assert.ok(state.toasts.some(t => t.type === 'warning'), 'Invalid transaction must show warning');

setEntry('payment', 50, 'USD');
const countBeforeCurrency = patient.billing.entries.length;
ctx.saveNasaqLedgerEntry({ preventDefault() {} }, patient.id);
assert.equal(patient.billing.entries.length, countBeforeCurrency, 'Mixed currencies within one patient ledger must be rejected');

const second = { id: 'P-002', name: 'مريض ثان', billing: { totalFee: 200, paidAmount: 0, currency: 'YER' } };
ctx.clinicDB.patients.push(second);
ctx.nasaqFinanceEnsureLedger(second);
second.billing.entries.push({ id: 'P-OTHER', type: 'payment', amount: 20, currency: 'YER', date: '2026-12-12' });
setEntry('payment', 100);
const expectedReceiptSequence = ctx.nasaqFinanceAllEntries().filter(e => e.type === 'payment' && e.date === '2026-12-12').length + 1;
ctx.saveNasaqLedgerEntry({ preventDefault() {} }, patient.id);
const newPayment = patient.billing.entries.find(e => e.type === 'payment' && e.amount === 100);
assert.ok(newPayment, 'Payment should be recorded');
assert.equal(newPayment.receiptNo, 'RC-20261212-' + String(expectedReceiptSequence).padStart(4, '0'), 'Receipt number must be sequential across patients');
assert.ok(storage.value.includes('"expenses":[]'), 'Patient DB should persist with expense ledger');
assert.equal(state.printCalls, 1, 'New payment should trigger receipt printing');

const usdPatient = { id: 'P-USD', name: 'مريض بالدولار', billing: { totalFee: 0, paidAmount: 0, currency: 'YER' } };
ctx.clinicDB.patients.push(usdPatient);
ctx.nasaqFinanceEnsureLedger(usdPatient);
setEntry('payment', 25, 'USD');
ctx.saveNasaqLedgerEntry({ preventDefault() {} }, usdPatient.id);
assert.equal(usdPatient.billing.currency, 'USD', 'First transaction must set the patient ledger currency');
assert.equal(usdPatient.billing.entries[0].currency, 'USD', 'First USD payment must remain denominated in USD');
assert.equal(state.printCalls, 2, 'First USD payment should also trigger receipt printing');

ctx.saveNasaqExpense({ preventDefault() {} });
assert.equal(ctx.clinicDB.expenses.length, 1, 'Expense should be recorded');
assert.ok(storage.value.includes('مواصلات'), 'Expense should be persisted in the patient database object');
assert.equal(ctx.clinicDB.expenses[0].voucherNo, 'EX-20261212-0001', 'Expense voucher should receive a sequential number');
ctx.printNasaqExpenseVoucher(ctx.clinicDB.expenses[0].id);
assert.equal(state.printCalls, 3, 'Expense voucher should invoke the print pipeline');

ctx.printNasaqPatientStatement(patient.id);
assert.match(reportArea.innerHTML, /الرصيد بعد الحركة/, 'Printed patient statement should include running balance');
assert.equal(state.printCalls, 4, 'Patient statement should invoke the print pipeline');
ctx.printNasaqFinanceSummary();
assert.equal(state.printCalls, 5, 'Financial summary should invoke the print pipeline');
ctx.printNasaqTransactionsReport();
assert.equal(state.printCalls, 6, 'Complete transaction report should invoke the print pipeline');
assert.match(reportArea.innerHTML, /مواصلات|سند صرف/, 'Complete transaction report should include expenses');

const beforeFailedWrite = patient.billing.entries.length;
storage.fail = true;
setEntry('charge', 25);
ctx.saveNasaqLedgerEntry({ preventDefault() {} }, patient.id);
assert.equal(patient.billing.entries.length, beforeFailedWrite, 'Failed local write must roll back the in-memory transaction');
console.log('PASS: finance syntax, legacy migration, ledger math, discount validation, currency consistency, sequential receipts, persistence, expenses, statement/summary print dispatch, and failed-write rollback.');
