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

const energyStart = source.indexOf('function applyNasaqEnergyAdjustment(){');
const energyEnd = source.indexOf('function onCaloriesManualEdit()', energyStart);
assert(energyStart >= 0 && energyEnd > energyStart, 'Clinical energy adjustment handler must exist');
const energyFn = source.slice(energyStart, energyEnd);
assert(energyFn.includes('populationRestricted') && energyFn.includes('consult.popGroup===\'maternal\''), 'General energy adjustments must remain restricted for pediatric and maternal groups');
assert(energyFn.includes('needsClinicalReason=(diseases.length>0||customDiseases.length>0)&&value!==0'), 'Diagnosed and custom disease cases must require a documented clinical rationale');
assert(energyFn.includes('clinicalReason.length<6'), 'A concise documented clinical rationale must be sufficient for disease cases');
assert(energyFn.includes('customDiseases.length>0'), 'Custom diagnoses must also require a documented clinical rationale');
assert(energyFn.includes('diseases.includes(\\'obesity_loss\\')'), 'Positive surplus must remain blocked for an active obesity weight-loss goal');
assert(source.includes('id="nasaq-energy-adjustment-clinical-reason"') && source.includes('applyNasaqEnergyAdjustment()'), 'Clinical rationale input must re-evaluate the selected adjustment as the specialist types');
assert(source.includes('calorieAdjustmentReason: consult.calorieAdjustmentReason ||'), 'Clinical rationale must be stored with the patient visit');
assert(source.includes('consult.calorieAdjustmentReason'), 'Clinical rationale must be included in the patient report');
assert(source.includes("onclick=\"exportPatientPlanPDF('${p.id}')\""), 'Patient directory cards must expose the plan PDF action directly');
assert(source.includes('function getNasaqExercisePlanFromForm()'), 'Exercise instructions must be captured as part of the saved visit');
assert(source.includes("exercisePlan: typeof getNasaqExercisePlanFromForm === 'function' ? getNasaqExercisePlanFromForm()"), 'Saved patient visit must persist its own exercise instructions while tolerating legacy/test contexts');
assert(source.includes('exercisePlan:latest.exercisePlan||{enabled:false}'), 'Patient PDF export must hydrate exercise instructions from that patient visit, not another open screen');
assert(source.includes('popGroup:latest.popGroup||patient.popGroup||\'adult\''), 'Patient PDF must retain the saved population group');
assert(source.includes('grid-template-columns:repeat(3,minmax(0,1fr))'), 'Daily meals page must use the three-column layout of the reference');
assert(source.includes('#f1d9f3') && source.includes('#9b168f'), 'Patient report must use the lavender/magenta visual identity of the Wafaa reference');


// Exercise the actual handler with a small DOM/consult stub: disease + rationale allows +300/+500;
// missing rationale does not apply; pediatric and maternal populations remain restricted.
const vm = require('node:vm');
function runEnergyAdjustment({value, diseases=[], customDiseases=[], popGroup='adult', age=35, rationale='سبب سريري موثق ومراجع للحالة'}){
  const elements={
    'nasaq-energy-adjustment':{value:String(value)},
    'nasaq-energy-adjustment-clinical-reason':{value:rationale},
    'nasaq-energy-adjustment-reason':{textContent:''},
    'out-calories-input':{value:''},
    'out-fiber':{textContent:''}
  };
  const context={consult:{baseTee:2000,calories:2000,age,ageUnit:'years',popGroup,diseases,customDiseases,macros:{}},document:{getElementById:id=>elements[id]||null},recomputeMacrosUI:()=>{}};
  vm.runInNewContext(energyFn+';this.applyNasaqEnergyAdjustment=applyNasaqEnergyAdjustment;',context);
  context.applyNasaqEnergyAdjustment();
  return {consult:context.consult,elements};
}
for(const value of [300,500]){
  const result=runEnergyAdjustment({value,diseases:['diabetes']});
  assert.equal(result.consult.calories,2000+value,'Disease case with documented rationale should apply '+value+' kcal');
  assert.equal(result.consult.calorieAdjustment,value,'Applied energy adjustment must be stored');
}
const conciseReason=runEnergyAdjustment({value:300,diseases:['malnutrition'],rationale:'زيادة وزن'});
assert.equal(conciseReason.consult.calories,2300,'A concise but meaningful clinical rationale should allow a documented +300 kcal adjustment');
const missingReason=runEnergyAdjustment({value:500,diseases:['diabetes'],rationale:''});
assert.equal(missingReason.consult.calories,2000,'Disease adjustment without rationale must not be applied');
assert.equal(missingReason.elements['nasaq-energy-adjustment'].value,'500','Selected adjustment must remain selected while waiting for rationale');
const pregnancy=runEnergyAdjustment({value:300,diseases:[],popGroup:'maternal'});
assert.equal(pregnancy.consult.calories,2000,'General adjustment must remain blocked for maternal population');
const obesity=runEnergyAdjustment({value:300,diseases:['obesity_loss'],rationale:'مبرر سريري موثق'});
assert.equal(obesity.consult.calories,2300,'A diagnosis alone must not block a clinician-selected adjustment when rationale is documented, except an active weight-loss goal');
const customDisease=runEnergyAdjustment({value:500,customDiseases:['مرض مزمن'],rationale:''});
assert.equal(customDisease.consult.calories,2000,'Custom disease without rationale must not apply an adjustment');

