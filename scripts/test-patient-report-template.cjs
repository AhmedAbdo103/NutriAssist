const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync('correct-source.html', 'utf8');
const start = source.indexOf('function exportPlanToPDF()');
const end = source.indexOf('\n        function ', start + 30);
assert(start >= 0 && end > start, 'Patient plan export function must exist');
const report = source.slice(start, end);
for (let page = 1; page <= 8; page++) {
  assert(report.includes('page(' + page + ','), 'Patient report must always include page ' + page);
}
assert(report.includes('src="nasaq-hand-portion"'), 'Page four must include the original hand portion image placeholder');
assert(report.includes('nutriassist_intake_'), 'Report must load this patient intake data dynamically');
assert(report.includes('nutriassist_adime_'), 'Report must load this patient ADIME data dynamically');
assert(report.includes('لم يتم تحديد') && report.includes('لم يتم تسجيل'), 'Missing data must be represented without removing sections');
assert(!report.includes('وفاء'), 'Reference patient personal data must not be copied into other patient reports');
assert(report.includes('page(3,') && report.includes('page(5,') && report.includes('page(6,') && report.includes('page(7,') && report.includes('page(8,'), 'Exchange, meals, supplements, notes and follow-up pages must remain present');

const printStart = source.indexOf('async function printNutriAssistPDF');
const printEnd = source.indexOf('\n        function ', printStart + 30);
const printFn = source.slice(printStart, printEnd);
assert(printFn.includes("'1440pt 810pt'"), 'Patient report page size must be 1440×810 pt');
assert(printFn.includes("assets/wafaa-hand-portion.webp"), 'Print flow must load the original hand illustration');
assert(printFn.includes('if (isWafaaPatientPlan && !handPortionImage)'), 'Missing hand image must stop export rather than omit page four');

const buildWorkflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
assert(buildWorkflow.includes('new PrintAttributes.MediaSize("NASAQ_16_9","Nasaq 16:9",20000,11250)'), 'Android native print must use the exact 20×11.25 inch patient report page');
assert(buildWorkflow.includes('new PrintAttributes.Margins(0,0,0,0)'), 'Patient report native print must not impose A4 margins');

const image = fs.readFileSync('assets/wafaa-hand-portion.webp');
assert.equal(image.toString('ascii', 0, 4), 'RIFF', 'Hand illustration must be a valid WebP asset');
assert.equal(image.toString('ascii', 8, 12), 'WEBP', 'Hand illustration must be a valid WebP asset');
console.log('PASS: eight-page patient report structure, page size, dynamic data, privacy, and original hand image');
