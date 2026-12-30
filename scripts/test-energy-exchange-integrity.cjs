const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const source = fs.readFileSync('correct-source.html', 'utf8');

function extractFunction(name, nextName) {
  const start = source.indexOf('function ' + name + '(');
  const end = source.indexOf('function ' + nextName + '(', start + 1);
  assert(start >= 0 && end > start, 'Could not locate ' + name + ' in application source');
  const chunk = source.slice(start, end);
  const close = chunk.lastIndexOf('}');
  assert(close > 0, 'Could not extract ' + name);
  return chunk.slice(0, close + 1);
}

const policySource = extractFunction('getNasaqEnergyAdjustmentPolicy', 'applyNasaqEnergyAdjustment');
const policy = vm.runInNewContext('(' + policySource + ')');

assert.equal(policy('maternal', 29, []).allowed, true, 'Pregnancy/lactation must allow an explicitly entered manual adjustment');
assert.equal(policy('pediatric', 0.8, []).allowed, true, 'Infants and children may receive an explicit clinician-entered adjustment');
assert.match(policy('pediatric', 0.8, []).message, /احتياج النمو/, 'Pediatric adjustments must display a growth-specific clinical caution');
assert.equal(policy('adult', 34, ['obesity_loss']).allowed, true, 'Adult obesity plans must permit an explicit clinician-entered adjustment');
assert.match(policy('adult', 34, ['obesity_loss']).message, /لم يُفرض عجز تلقائي/, 'Obesity must not silently force a deficit');
assert.equal(policy('elderly', 72, []).allowed, true, 'Older adults may use an individually reviewed manual adjustment');
assert.match(policy('elderly', 72, []).message, /فقد العضلات/, 'Older adult adjustments must display a clinical caution');

const applySource = extractFunction('applyNasaqEnergyAdjustment', 'onCaloriesManualEdit');
function runAdjustment({ popGroup, age, diseases = [], direction, amount, baseTee }) {
  const elements = {
    'nasaq-energy-adjustment': { value: String(direction) },
    'nasaq-energy-adjustment-amount': { value: String(amount) },
    'nasaq-energy-adjustment-reason': { textContent: '' },
    'out-calories-input': { value: '' },
    'out-fiber': { textContent: '' }
  };
  const consult = { popGroup, age, ageUnit: 'years', diseases, customDiseases: [], baseTee, calories: baseTee, calorieAdjustment: 0 };
  const context = {
    consult,
    document: { getElementById: id => elements[id] || null, querySelectorAll: () => [] },
    getNasaqEnergyAdjustmentPolicy: policy,
    showToast: () => {},
    recomputeMacrosUI: () => {}
  };
  vm.runInNewContext('(' + applySource + ')()', context);
  return { consult, elements };
}

let result = runAdjustment({ popGroup: 'adult', age: 34, direction: -1, amount: 300, baseTee: 2000 });
assert.equal(result.consult.calories, 1700, 'Adult manual deficit must subtract the entered amount');
assert.equal(result.consult.calorieAdjustment, -300, 'Signed deficit must be recorded');
assert.equal(result.consult.calorieAdjustmentAmount, 300, 'Adjustment amount must be stored separately');

result = runAdjustment({ popGroup: 'maternal', age: 29, direction: 1, amount: 300, baseTee: 2300 });
assert.equal(result.consult.calories, 2600, 'Pregnancy/lactation must apply only the explicitly entered manual adjustment');
assert.equal(result.consult.calorieAdjustment, 300, 'Maternal manual adjustment must be recorded exactly');
assert.match(result.elements['nasaq-energy-adjustment-reason'].textContent, /الحمل والرضاعة/);

result = runAdjustment({ popGroup: 'pediatric', age: 0.8, direction: -1, amount: 300, baseTee: 900 });
assert.equal(result.consult.calories, 600, 'An explicit pediatric adjustment must update the actual energy target');
assert.equal(result.consult.calorieAdjustment, -300, 'The pediatric adjustment must be recorded exactly');
assert.match(result.elements['nasaq-energy-adjustment-reason'].textContent, /احتياج النمو/);

result = runAdjustment({ popGroup: 'elderly', age: 72, direction: 1, amount: 300, baseTee: 1800 });
assert.equal(result.consult.calories, 2100, 'Older adult manual adjustment must update the actual energy target');
assert.match(result.elements['nasaq-energy-adjustment-reason'].textContent, /كبار السن/);

result = runAdjustment({ popGroup: 'adult', age: 45, diseases: ['obesity_loss'], direction: -1, amount: 300, baseTee: 2100 });
assert.equal(result.consult.calories, 1800, 'Explicit obesity deficit must update the actual energy target');
assert.match(result.elements['nasaq-energy-adjustment-reason'].textContent, /السمنة/);

const auditSource = extractFunction('getNasaqExchangeDistributionAudit', 'updateNasaqExchangeSummary');
const groups = ['milk_lowfat', 'starches'];
const meals = [{ id: 'breakfast' }, { id: 'lunch' }];
function runAudit(plan) {
  const context = {
    NASAQ_EXCHANGE_PLAN_GROUPS: groups,
    NASAQ_EXCHANGE_MEALS: meals,
    nasaqExchangeQuota: { milk_lowfat: 2, starches: 0 },
    nasaqExchangePlan: plan,
    consult: { mealSlotEnabled: {} },
    initializeNasaqExchangePlan: () => {},
    nasaqExchangeQuotasComplete: () => true,
    getNasaqExchangeGroup: id => ({ name: id })
  };
  return vm.runInNewContext('(' + auditSource + ')()', context);
}
let audit = runAudit({ milk_lowfat: { breakfast: 1, lunch: 2 }, starches: {} });
assert.equal(audit.valid, false, 'A quota of two distributed as three must fail the audit');
assert.equal(audit.issues.length, 1);
assert.equal(audit.issues[0].difference, 1);
audit = runAudit({ milk_lowfat: { breakfast: 1, lunch: 1 }, starches: {} });
assert.equal(audit.valid, true, 'Exact quota distribution must pass the audit');

assert.match(source, /consult\.calculationIdentity = adjustmentIdentity[\s\S]{0,500}applyNasaqEnergyAdjustment\(\)/, 'Recalculation must reapply a previously selected adjustment after refreshing the baseline');
assert.match(source, /exchangeAudit\.complete&&!exchangeAudit\.valid/, 'Save/export flows must block mismatched exchange quotas');
assert.match(source, /calorieAdjustmentAmount: consult\.calorieAdjustmentAmount/, 'Saved visits must retain the explicit adjustment amount');

console.log('Energy adjustment and exchange quota regression tests passed.');
