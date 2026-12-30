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
assert(printFn.includes('if (!isWafaaPatientPlan) prepareNutriAssistReportLayout(jobName)'), 'The eight-page patient plan must not receive an extra generic header page');

const buildWorkflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
assert(buildWorkflow.includes('new PrintAttributes.MediaSize("NASAQ_16_9","Nasaq 16:9",20000,11250)'), 'Android native print must use the exact 20×11.25 inch patient report page');
assert(buildWorkflow.includes('new PrintAttributes.Margins(0,0,0,0)'), 'Patient report native print must not impose A4 margins');

const image = fs.readFileSync('assets/wafaa-hand-portion.webp');
assert.equal(image.toString('ascii', 0, 4), 'RIFF', 'Hand illustration must be a valid WebP asset');
assert.equal(image.toString('ascii', 8, 12), 'WEBP', 'Hand illustration must be a valid WebP asset');
console.log('PASS: eight-page patient report structure, page size, dynamic data, privacy, and original hand image');

const profileExport = source.slice(source.indexOf('async function exportPatientPlanPDF'), source.indexOf('function renderProfileView'));
assert(profileExport.includes('latest.exchangePlan') && profileExport.includes('latest.exchangeQuota'), 'Patient profile export must hydrate the selected patient latest saved exchange plan');
assert(profileExport.includes('latest.meals') && profileExport.includes('latest.macros'), 'Patient profile export must use the selected patient latest saved meals and macros');
assert(profileExport.includes('finally{') && profileExport.includes('nasaqExchangePlan=previousExchangePlan'), 'Patient export must restore the currently open consultation and exchange state after printing');
assert(source.includes("planPdfBtn.id = 'p-patient-plan-pdf-btn'"), 'Patient profile must expose a dedicated food-plan PDF action');
assert(source.includes('planPdfBtn.onclick = () => exportPatientPlanPDF(p.id)'), 'Patient profile PDF action must export the currently opened patient, not the last edited patient');
assert(source.includes("planPdfBtn.textContent = 'طباعة الخطة الغذائية PDF'"), 'Patient profile PDF action must be clearly labeled');
assert(source.includes('ملف الخطة الغذائية PDF') && source.includes('طباعة سجل المريض'), 'Patient profile must distinguish the food plan PDF from the visit-history printout');

const policyStart = source.indexOf('function getNasaqEnergyAdjustmentPolicy(');
const policyEnd = source.indexOf('function applyNasaqEnergyAdjustment()', policyStart);
assert(policyStart >= 0 && policyEnd > policyStart, 'Clinical energy adjustment policy must exist');
const policyFn = source.slice(policyStart, policyEnd);
const energyStart = source.indexOf('function applyNasaqEnergyAdjustment(){');
const energyEnd = source.indexOf('function onCaloriesManualEdit()', energyStart);
assert(energyStart >= 0 && energyEnd > energyStart, 'Clinical energy adjustment handler must exist');
const energyFn = source.slice(energyStart, energyEnd);
assert(policyFn.includes("if(group==='maternal')return {allowed:true") && policyFn.includes("if(group==='pediatric'||(Number.isFinite(age)&&age<18))return {allowed:true"), 'Maternal and pediatric cases must allow explicit manual adjustments with clinical caution');
assert(energyFn.includes('policyDiseases') && energyFn.includes('consult.calorieAdjustment=value'), 'Diagnosed and custom disease cases must preserve an explicitly selected adjustment');
assert(energyFn.includes('تنبيه سريري: توجد حالة مرضية'), 'Disease cases must receive a warning without a rationale field');
assert(!source.includes('nasaq-energy-adjustment-clinical-reason'), 'The obsolete clinical rationale input must be removed');
assert(!source.includes('calorieAdjustmentReason'), 'The obsolete clinical rationale must not be saved, hydrated, or printed');
assert(!source.includes('مبرر التعديل السريري'), 'The patient report must not contain an empty clinical rationale row');
assert(source.includes('calorieAdjustment: consult.calorieAdjustment ?? null'), 'The selected energy adjustment itself must remain saved with the patient visit');
assert(source.includes('calorieAdjustment:latest.calorieAdjustment??null'), 'The selected energy adjustment must be restored when opening a saved patient');

const vm = require('node:vm');
function runEnergyAdjustment({value, diseases=[], customDiseases=[], popGroup='adult', age=35}) {
  const elements = {
    'nasaq-energy-adjustment': { value: String(value > 0 ? 1 : value < 0 ? -1 : 0) },
    'nasaq-energy-adjustment-amount': { value: String(Math.abs(value) || 300) },
    'nasaq-energy-adjustment-reason': { textContent: '' },
    'out-calories-input': { value: '' },
    'out-fiber': { textContent: '' }
  };
  const context = {
    consult: { baseTee: 2000, calories: 2000, age, ageUnit: 'years', popGroup, diseases, customDiseases, macros: {} },
    document: { getElementById: id => elements[id] || null },
    recomputeMacrosUI: () => {},
    showToast: () => {}
  };
  vm.runInNewContext(policyFn + ';this.getNasaqEnergyAdjustmentPolicy=getNasaqEnergyAdjustmentPolicy;', context);
  vm.runInNewContext(energyFn + ';this.applyNasaqEnergyAdjustment=applyNasaqEnergyAdjustment;', context);
  context.applyNasaqEnergyAdjustment();
  return { consult: context.consult, elements };
}
for (const value of [300, 500, -425]) {
  const result = runEnergyAdjustment({ value, diseases: ['diabetes'] });
  assert.equal(result.consult.calories, 2000 + value, 'Adult disease adjustment must apply ' + value + ' kcal without requiring rationale');
  assert.equal(result.consult.calorieAdjustment, value, 'Applied energy adjustment must be stored');
  assert(result.elements['nasaq-energy-adjustment-reason'].textContent.includes('تنبيه سريري: توجد حالة مرضية'), 'Disease adjustment must show a warning only');
}
const customDisease = runEnergyAdjustment({ value: 500, customDiseases: ['مرض مزمن'] });
assert.equal(customDisease.consult.calories, 2500, 'Custom adult disease adjustment must apply without rationale');
assert(customDisease.elements['nasaq-energy-adjustment-reason'].textContent.includes('تنبيه سريري: توجد حالة مرضية'), 'Custom disease must also trigger the warning');
const healthyAdult = runEnergyAdjustment({ value: 300 });
assert.equal(healthyAdult.consult.calories, 2300, 'Adult without a diagnosis must retain the selected adjustment');
assert(!healthyAdult.elements['nasaq-energy-adjustment-reason'].textContent.includes('تنبيه سريري'), 'Healthy adult must not receive a disease warning');
for (const pediatric of [{ popGroup: 'pediatric' }, { popGroup: 'adult', age: 16 }]) {
  for (const value of [300, 500, -300, -500, 0]) {
    const adjusted = runEnergyAdjustment({ value, ...pediatric });
    assert.equal(adjusted.consult.calories, 2000 + value, 'Children must use the same manual calorie adjustment as adults');
    assert.equal(adjusted.consult.calorieAdjustment, value, 'Pediatric adjustment must be stored exactly');
  }
}
const maternal = runEnergyAdjustment({ value: 300, popGroup: 'maternal' });
assert.equal(maternal.consult.calories, 2300, 'Pregnancy/lactation must apply the amount explicitly entered by the specialist');
assert.equal(maternal.consult.calorieAdjustment, 300, 'Pregnancy/lactation manual adjustment must be saved exactly');
assert.match(maternal.elements['nasaq-energy-adjustment-reason'].textContent, /الحمل والرضاعة/, 'Pregnancy/lactation must display a clinical caution');
assert(source.includes('لم تُضف أي سعرات تلقائيًا') && !source.includes('const mMods = { preg1: 0, preg2: 340, preg3: 452, lact1: 330, lact2: 400 }'), 'Pregnancy/lactation stage must not add calories automatically');
console.log('PASS: explicit manual adjustment for all groups, disease warnings, no rationale field, and no automatic maternal calories');
