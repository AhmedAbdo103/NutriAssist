const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("correct-source.html", "utf8");
const inlineScripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(match => !/\bsrc\s*=/i.test(match[1]) && !/\btype\s*=\s*["']application\/json["']/i.test(match[1]));
assert(inlineScripts.length > 0, "Application inline JavaScript must exist");
for (const [index, match] of inlineScripts.entries()) {
  new vm.Script(match[2], { filename: "correct-source.html:inline-script-" + (index + 1) });
}
assert(source.includes("function showStartupError(error)"), "Startup failures must show a visible diagnostic instead of a blank screen");
assert(!source.includes("{id:'teacher',title:'وضع الأستاذ والمقيم العلمي'"), "Teacher/scientific evaluator mode must be removed from the offline assistant");
assert(!source.includes("function suggestNasaqExchangePlan"), "Exchange planner must not auto-generate serving counts");
assert(source.includes('id="nasaq-exchange-meal-mobile"') && source.includes('sm:hidden space-y-2'), "Exchange distribution must provide a dedicated compact mobile layout");
assert(source.includes('hidden sm:block overflow-x-auto') && source.includes('المعتمد:') && source.includes('المتبقي:'), "Exchange table must show approved and remaining servings beside each group while preserving the desktop table");
assert(source.includes("وزّع الحصص على الوجبات؛ لا يمكن تجاوز الإجمالي المحدد لكل مجموعة."), "Distribution guidance must be concise and retain the no-over-allocation warning");
assert(source.includes("function renderFoodPickerList()") && source.includes("مقترح لوجبة ") && source.includes("بقية الأطعمة"), "Food picker must show meal suggestions and the remaining foods together");
assert(source.includes("oninput=") && source.includes("renderFoodPickerList()") && source.includes("clearFoodPickerSearch()"), "Food picker must support immediate search and a clear-search action");
assert(!source.includes('data-food-picker-filter="all"') && !source.includes('data-food-picker-filter="suggested"'), "Food picker must not hide the remaining foods behind a filter toggle");
const normalizerStart = source.indexOf("function normalizeFoodPickerText(value)");
const normalizerEnd = source.indexOf("\n        function getFoodPickerSuggestionScore", normalizerStart);
assert(normalizerStart >= 0 && normalizerEnd > normalizerStart, "Food search normalizer must exist");
const normalizerSandbox = {};
vm.runInNewContext(source.slice(normalizerStart, normalizerEnd) + "\nthis.normalizeFoodPickerText = normalizeFoodPickerText;", normalizerSandbox);
assert.equal(normalizerSandbox.normalizeFoodPickerText("  إِبْرِيقُ  قَهْوَة  "), "ابريققهوه", "Search normalization must ignore Arabic diacritics, hamza and extra spaces");
assert.equal(normalizerSandbox.normalizeFoodPickerText("مسؤول"), "مسوول", "Search normalization must normalize waw hamza");
assert.equal(normalizerSandbox.normalizeFoodPickerText("مسئول"), "مسيول", "Search normalization must normalize ya hamza");

assert(source.includes("nasaqExchangePlan[id][meal]=n===0?null:Number(n.toFixed(3))"), "Blank/zero exchange portions must remain unassigned and manual portions must accept fractional values");
assert(source.includes("function updateNasaqExchangeQuota(id,value)") && source.includes("function showNasaqExchangePage(page)") && source.includes("q>10000"), "Exchange totals must accept flexible numeric values and remain separate from meal distribution");
assert(source.includes("other+n>quota+0.000001"), "Meal distribution must reject allocations above the approved group quota while tolerating decimal precision");
assert(source.includes("Number(n.toFixed(3))"), "Exchange portion controls must preserve flexible decimal values");
assert(source.includes("const NASAQ_EXCHANGE_PLAN_GROUPS=['milk_lowfat','vegetables','fruits','starches','meat_lean','fats']"), "Exchange groups must follow dairy, vegetables, fruits, starches, meat and fats order");
assert(source.includes("activity: 1.2") && source.includes("option value=\"1.37\"") && source.includes("option value=\"1.5\"") && source.includes("option value=\"1.7\"") && source.includes("option value=\"1.9\""), "Activity factors must match the requested five levels");
assert(source.includes("background:#fff!important;color:rgb(var(--brand-800))") && source.includes("text-shadow:none!important"), "Birthday date label must retain readable contrast on light occasion cards");
assert(source.includes("bg-brand-50 dark:bg-brand-500/10 text-brand-700 dark:text-brand-300"), "For-you shortcut must inherit the selected app accent color");

assert(source.includes("consult.phone = phone ? countryCode + phoneDigits.replace(/^0+/, '') : '';"), "Patient phone must retain the selected country code and normalized digits");
assert(!source.includes("consult.name = name; consult.phone = phone;"), "Raw phone input must not overwrite the normalized international phone number");
assert(source.includes("initApp().catch(showStartupError)"), "The previously working application startup path must be preserved");
assert.equal(source.split("initApp().catch(showStartupError)").length - 1, 1, "Application initialization must run exactly once");
assert(!source.includes("reportNasaqStartupFailure"), "The unused replacement startup handler must be removed");
assert(source.includes('id="nasaq-energy-adjustment-amount"') && source.includes('<option value="1">زيادة (+)</option>') && source.includes('<option value="-1">إنقاص (−)</option>') && source.includes('onclick="applyNasaqEnergyAdjustment()"') && source.includes('placeholder="أدخل المقدار بنفسك"'), "Calorie adjustment must require a manually entered amount and an explicit Apply click; it must not default to 300 or apply while typing");
const policyStart=source.indexOf("function getNasaqEnergyAdjustmentPolicy(");
const policyEnd=source.indexOf("function applyNasaqEnergyAdjustment()",policyStart);
assert(policyStart>=0&&policyEnd>policyStart,"Calorie adjustment policy boundaries missing");
const policyFunction=source.slice(policyStart,policyEnd);
const adjustmentStart=source.indexOf("function applyNasaqEnergyAdjustment(){");
const adjustmentEnd=source.indexOf("function onCaloriesManualEdit()",adjustmentStart);
assert(adjustmentStart>=0&&adjustmentEnd>adjustmentStart,"Calorie adjustment function boundaries missing");
const adjustmentFunction=source.slice(adjustmentStart,adjustmentEnd);
function runEnergyAdjustment({popGroup="adult",diseases=[],age=undefined,ageUnit="years",direction=0,amount=300,clinicalReason="مبرر سريري واضح وموثق للحالة"} ){
 const elements={
  "nasaq-energy-adjustment":{value:String(direction)},
  "nasaq-energy-adjustment-amount":{value:String(amount)},
  "nasaq-energy-adjustment-reason":{textContent:""},
  "nasaq-energy-adjustment-clinical-reason":{value:clinicalReason},
  "out-calories-input":{value:""},
  "out-fiber":{textContent:""}
 };
 const calls={macros:0};
 const sandbox={consult:{popGroup,diseases,age,ageUnit,baseTee:2000,calories:2000,fiber:28,macros:{}},document:{getElementById:id=>elements[id]||null},recomputeMacrosUI:()=>{calls.macros++;},showToast:()=>{},Math,Number};
 vm.createContext(sandbox);
 vm.runInContext(policyFunction+"\nthis.getNasaqEnergyAdjustmentPolicy=getNasaqEnergyAdjustmentPolicy;",sandbox);
 vm.runInContext(adjustmentFunction+"\nthis.applyNasaqEnergyAdjustment=applyNasaqEnergyAdjustment;",sandbox);
 sandbox.applyNasaqEnergyAdjustment();
 return {consult:sandbox.consult,elements,calls};
}
for(const [direction,amount] of [[0,300],[1,300],[1,725],[-1,425]]){
 const expected=2000+direction*amount;
 const adjusted=runEnergyAdjustment({direction,amount});
 assert.equal(adjusted.consult.calories,expected,"Final calories must apply the manually entered direction and amount exactly once");
 assert.equal(adjusted.consult.fiber,Math.round((expected/1000)*14),"Fiber must be recalculated from final calories");
 assert.equal(adjusted.calls.macros,1,"Macro targets must be recalculated after the energy adjustment");
}
for(const pediatric of [{popGroup:"pediatric",diseases:[]},{popGroup:"adult",diseases:[],age:16,ageUnit:"years"}]){
 for(const [direction,amount] of [[1,300],[1,500],[-1,300],[-1,500],[0,500]]){
  const adjusted=runEnergyAdjustment({...pediatric,direction,amount});
  assert.equal(adjusted.consult.calories,2000+direction*amount,"Children must use the same manual calorie increase/decrease controls as adults");
  assert.equal(adjusted.consult.calorieAdjustment,direction*amount,"The pediatric adjustment must be stored exactly once");
  assert.equal(adjusted.calls.macros,1,"Pediatric macro targets must recalculate after adjustment");
 }
}
const maternalManual=runEnergyAdjustment({popGroup:"maternal",diseases:[],direction:1,amount:500});
assert.equal(maternalManual.consult.calories,2500,"Pregnancy/lactation must apply the manually selected amount only");
assert.equal(maternalManual.consult.calorieAdjustment,500,"Maternal manual adjustment must be recorded exactly");
assert.match(maternalManual.elements["nasaq-energy-adjustment-reason"].textContent,/الحمل والرضاعة/,"Maternal manual adjustment must show a stage-specific clinical caution");
for(const [direction,amount] of [[1,300],[1,500],[-1,425]]){
 const allowed=runEnergyAdjustment({diseases:["kidney"],direction,amount,clinicalReason:""});
 assert.equal(allowed.consult.calories,2000+direction*amount,"Disease cases must apply the selected increase or decrease without requiring a written rationale");
 assert.equal(allowed.consult.calorieAdjustment,direction*amount,"The selected disease-case energy adjustment must be stored");
 assert.match(allowed.elements["nasaq-energy-adjustment-reason"].textContent,/تنبيه سريري: توجد حالة مرضية/,"Disease-case adjustments must show a clinical caution instead of blocking the calculation");
}
const obesitySurplus=runEnergyAdjustment({diseases:["obesity_loss"],direction:1,amount:300,clinicalReason:""});
assert.equal(obesitySurplus.consult.calories,2300,"Do not silently block the specialist-selected adjustment in an adult diagnosis case");
assert.match(obesitySurplus.elements["nasaq-energy-adjustment-reason"].textContent,/تنبيه سريري/,"Adult diagnosis cases must display the clinical caution");

assert(!source.includes('<span>المزيد</span>'), "Redundant more navigation entry must be removed when the side drawer is available");
assert(source.includes("selectConsultGender(userProfile?.gender === 'female' ? 'female' : userProfile?.gender === 'male' ? 'male'"), "App entry must preserve the saved profile sex instead of forcing a default female selection");
assert(source.includes("popGroup: 'adult', gender: 'male'"), "Initial consult sex must not default to female before the saved profile is applied");
assert(source.includes("{id:'visits',title:'زيارات ومتابعة المريض'") && source.includes("{id:'anthropometry',title:'القياسات الجسمية'") && source.includes("{id:'manual-macros',title:'تعديل أهداف المغذيات يدويًا'"), "Offline assistant must cover patient follow-up, anthropometry and manual macro targets");
assert(source.includes("{id:'portion-entry',title:'إدخال حصص البدائل'") && source.includes("{id:'assistant-help',title:'طريقة سؤال مساعد نَسَق'"), "Offline assistant must explain exchange entry and its own limitations");
assert(!source.includes("{id:'teacher',title:'وضع الأستاذ والمقيم العلمي'") && source.includes("{id:'local-food-library',title:'مكتبة الأغذية المحلية'"), "Teacher evaluator must be removed while the local-food-library explanation remains");
assert.equal((source.match(/onclick="generateNasaqClinicalCase\(\)"/g)||[]).length,1,"Clinical case simulator must appear only once in the user interface");
const learningStart=source.indexOf('id="screen-learning"'), learningEnd=source.indexOf("</section>",learningStart);
assert(learningStart>=0&&learningEnd>learningStart&&!source.slice(learningStart,learningEnd).includes("سجل تطور الحالة"), "Unrequested patient progress log must not appear in the training screen");
const navigationReadyStart = source.indexOf("window.addEventListener('DOMContentLoaded', () => {", source.indexOf("window.addEventListener('nasaqbackbutton'"));
const navigationReadyEnd = source.indexOf("\n        });", navigationReadyStart);
assert(navigationReadyStart >= 0 && navigationReadyEnd > navigationReadyStart, "Primary DOM-ready initialization handler must exist");
const navigationReadyHandler = source.slice(navigationReadyStart, navigationReadyEnd);
assert(navigationReadyHandler.indexOf("initNutriAssistPickers()") >= 0 && navigationReadyHandler.indexOf("initNutriAssistPickers()") < navigationReadyHandler.indexOf("initApp().catch(showStartupError)"), "Picker initialization must retain the previously working order");
assert(navigationReadyHandler.includes("history.replaceState") && navigationReadyHandler.includes("catch (error)"), "Optional navigation/history failures must be isolated");

assert(source.includes("addEventListener('unhandledrejection'"), "Unhandled startup promise failures must be reported");
assert(source.includes(".hidden{display:none!important}"), "Initial hidden screens must not depend solely on generated CSS");
assert(source.includes("foodsDB = mergeDefaultFoodsWithSavedFoods(foodsDB, DEFAULT_FOODS)"), "App upgrades must refresh built-in food reference records");
const foodMergeStart=source.indexOf("function mergeDefaultFoodsWithSavedFoods(");
const foodMergeEnd=source.indexOf("\n        const MEAL_SLOTS",foodMergeStart);
assert(foodMergeStart>=0&&foodMergeEnd>foodMergeStart,"Built-in food migration helper boundaries missing");
const foodMergeSandbox={};
vm.createContext(foodMergeSandbox);
vm.runInContext(source.slice(foodMergeStart,foodMergeEnd)+"\nthis.mergeDefaultFoodsWithSavedFoods=mergeDefaultFoodsWithSavedFoods;",foodMergeSandbox);
const mergedFoods=foodMergeSandbox.mergeDefaultFoodsWithSavedFoods(
  [{id:"f1",title:"قديم",cal:999,patientPortion:"كوب خاص"},{id:"custom-1",title:"غذاء أضافه المستخدم",cal:50}],
  [{id:"f1",title:"مرجع محدث",cal:155,notes:"USDA FoodData Central; FDC 173424"},{id:"f2",title:"غذاء مرجعي جديد",cal:100}]
);
assert.equal(mergedFoods.find(food=>food.id==="f1").cal,155,"Upgrade must refresh stale built-in nutrient values");
assert.equal(mergedFoods.find(food=>food.id==="f1").patientPortion,"كوب خاص","Upgrade must preserve user household display overrides");
assert.equal(mergedFoods.find(food=>food.id==="custom-1").title,"غذاء أضافه المستخدم","Upgrade must preserve user-added foods");
assert.ok(mergedFoods.some(food=>food.id==="f2"),"Upgrade must append newly added built-in reference foods");


const start = source.indexOf("function computeBMRByEquation(");
const end = source.indexOf("\n        function toggleEquationInputs()", start);
assert(start >= 0 && end > start, "Could not locate computeBMRByEquation in source");
const functionSource = source.slice(start, end);
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(functionSource + "\nthis.computeBMRByEquation = computeBMRByEquation;", sandbox);
const calc = sandbox.computeBMRByEquation;

function near(actual, expected, label, tolerance = 0.02) {
  assert.ok(Number.isFinite(actual), label + ": result must be finite");
  assert.ok(Math.abs(actual - expected) <= tolerance, label + ": expected " + expected + ", got " + actual);
}

// Input validation must reject invalid units, missing sex, and unknown equation keys.
assert.throws(() => calc("mifflin", "", 70, 175, 30), /تحديد الجنس/);
assert.throws(() => calc("mifflin", "male", 70, 0, 30), /الطول/);
assert.throws(() => calc("mifflin", "male", 70, 175, 121), /العمر/);
assert.throws(() => calc("not-a-formula", "male", 70, 175, 30), /غير معروفة/);
assert.throws(() => calc("mifflin", "male", "abc", 175, 30), /أرقام صحيحة/);

// Published-formula spot checks using fixed reference inputs.
near(calc("mifflin", "male", 70, 175, 30), 1648.75, "Mifflin male");
near(calc("mifflin", "female", 60, 165, 30), 1320.25, "Mifflin female");
near(calc("harris_orig", "male", 70, 175, 30), 1702.0125, "Harris-Benedict original male");
near(calc("harris_rev", "female", 60, 165, 30), 1383.683, "Harris-Benedict revised female");
near(calc("who_fao", "male", 70, 175, 25), 1750, "WHO/FAO/UNU male 18-30");
near(calc("who_fao", "female", 60, 165, 25), 1378, "WHO/FAO/UNU female 18-30");
near(calc("schofield", "male", 70, 175, 25), 1746.19, "Schofield male 18-30");
near(calc("schofield", "male", 12, 90, 2), 683.744, "Schofield male under 3");
near(calc("schofield", "female", 20, 110, 5), 892.2, "Schofield female 3-10");
near(calc("schofield", "male", 50, 165, 15), 1542.5, "Schofield male 10-18");
near(calc("schofield", "female", 60, 165, 45), 1333.16, "Schofield female 30-60");
near(calc("schofield", "male", 70, 175, 65), 1407.47, "Schofield male over 60");
near(calc("owen", "male", 70, 175, 30), 1593, "Owen male");
near(calc("curreri", "male", 70, 175, 30, { tbsa: 20 }), 2550, "Curreri adult burn example");
near(calc("ireton", "male", 80, 175, 40, { iretonMode: "vent", trauma: true, burn: false }), 2227, "Ireton-Jones ventilated example");
near(calc("ireton", "male", 80, 175, 40, { iretonMode: "spont" }), 2189, "Ireton-Jones spontaneous BMI at or below 27");
near(calc("ireton", "male", 90, 175, 40, { iretonMode: "spont" }), 1830, "Ireton-Jones spontaneous BMI above 27");
near(calc("ireton", "male", 80, 175, 40, { iretonMode: "vent", trauma: true, burn: true }), 3067, "Ireton-Jones ventilated with burn");

assert.throws(() => calc("mifflin", "male", 70, 175, 18), /19–78/);
assert.throws(() => calc("curreri", "male", 70, 175, 60, { tbsa: 20 }), /16–59/);
assert.throws(() => calc("curreri", "male", 70, 175, 30, { tbsa: 0 }), /TBSA/);
assert.throws(() => calc("owen", "male", 70, 175, 83), /18–82/);
assert.throws(() => calc("owen", "female", 60, 165, 66), /18–65/);
assert.throws(() => calc("ireton", "male", 80, 175, 17, { iretonMode: "spont" }), /بالغين/);

// Ensure the exchange table's previously missing fat exchange is no longer null.
const exchangeMatch = source.match(/const FOOD_EXCHANGE_DB = (\[[\s\S]*?\]);/);
assert(exchangeMatch, "Could not locate FOOD_EXCHANGE_DB");
const exchanges = JSON.parse(exchangeMatch[1]);
const exchangeOrder=["milk_nonfat","milk_lowfat","milk_whole","vegetables","fruits","starches","other_carbs","meat_very_lean","meat_lean","meat_medium","meat_high","fats"];
assert.deepEqual(exchanges.map(item=>item.id),exchangeOrder,"Food exchange database must display dairy, vegetables, fruits, starches, meat and fats in the requested order");
const fatExchange = exchanges.find(item => item.id === "fats");
assert(fatExchange, "Fat exchange group missing");
assert.equal(fatExchange.cal, "45", "Fat exchange calories should be 45 kcal");
assert.equal(fatExchange.fat, "5", "Fat exchange fat should be 5 g");
assert.notEqual(fatExchange.cal, null, "Fat exchange calories must not be null");
assert.equal(fatExchange.carbs, "0", "Fat exchange carbohydrate should be explicitly zero");
assert.equal(fatExchange.protein, "0", "Fat exchange protein should be explicitly zero");
const fruitExchange = exchanges.find(item => item.id === "fruits");
const vegetableExchange = exchanges.find(item => item.id === "vegetables");
const meatExchanges = exchanges.filter(item => item.id.startsWith("meat_"));
assert.equal(fruitExchange.protein, "—", "Fruit exchange source may omit protein rather than assume all fruits are exactly zero");
assert.equal(fruitExchange.fat, "0", "Fruit exchange fat should be explicitly zero");
assert.equal(vegetableExchange.fat, "0", "Non-starchy vegetable exchange fat should be explicitly zero");
assert(meatExchanges.every(item => item.carbs === "0"), "Meat exchange carbohydrate should be explicitly zero");
assert(!fruitExchange.items.some(item => item[0] === "موز" || item[0] === "بلح أو تمر"), "Ambiguous banana/date exchange portions must not return");
assert(!meatExchanges[0].items.some(item => item[0].includes("السالمون")), "Salmon must not be classified as very-lean without a defined type and preparation");

const foodMarker = source.indexOf("DEFAULT_FOODS = [");
assert(foodMarker >= 0, "Default food database missing");
const foodStart = source.indexOf("[", foodMarker);
let depth = 0, quote = null, escaped = false, foodEnd = -1;
for (let i = foodStart; i < source.length; i++) {
  const ch = source[i];
  if (quote) {
    if (escaped) escaped = false;
    else if (ch === "\\") escaped = true;
    else if (ch === quote) quote = null;
    continue;
  }
  if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
  if (ch === "[") depth++;
  else if (ch === "]" && --depth === 0) { foodEnd = i + 1; break; }
}
assert(foodEnd > foodStart, "Could not parse default food database");
const defaultFoods = vm.runInNewContext(source.slice(foodStart, foodEnd));
assert(defaultFoods.length >= 250, "Default food database unexpectedly shrank");
assert(Array.from({length:defaultFoods.length},(_,index)=>Object.prototype.hasOwnProperty.call(defaultFoods,index)).every(Boolean), "Default food database must not contain sparse empty entries");
assert(defaultFoods.every(food=>food&&typeof food==="object"&&typeof food.title==="string"), "Every default food entry must be a complete food object");
assert(defaultFoods.every(food => [food.cal, food.p, food.c, food.f].every(Number.isFinite)), "Every default food must have numeric kcal and macros");
assert(source.includes("const readRequiredNumber = id =>"), "Blank food nutrient fields must not become zero");
assert(source.includes("saveAutomaticBackup();\n            e.target.reset();"), "Custom food additions must refresh automatic backup");
assert(source.includes("dispatchEvent(new Event('change', {bubbles:true}))"), "Food category picker must refresh after form reset");

// Offline and duplicated-picker regression checks.
assert(!source.includes("https://cdn.tailwindcss.com"), "Tailwind CDN must not be required at runtime");
assert(!source.includes("https://unpkg.com/lucide"), "Lucide CDN must not be required at runtime");
assert(source.includes('href="tailwind.css"'), "Local Tailwind stylesheet link missing");
assert(source.includes('src="lucide.js"'), "Local Lucide script link missing");
assert(!source.includes("function initNutriCustomSelects"), "Obsolete duplicate picker initializer remains");
assert(source.includes("function initNutriAssistPickers"), "Unified picker initializer missing");
assert(source.includes("verifiedDeveloperSession === true"), "Developer session must rely on verified runtime state");
assert(source.includes("function setDeveloperWorkspaceMode"), "Actual developer workspace switch missing");
assert(source.includes("na-workspace-status-banner"), "Developer workspace status banner missing");
assert(!source.includes("setRolePreview(") && !source.includes("na-role-preview-modal"), "Obsolete preview-only role UI remains");
assert(source.includes("localStorage.removeItem('nutriassist_adime_' + String(id))"), "Patient deletion must remove its ADIME record");
assert(source.includes("localStorage.removeItem('nutriassist_intake_' + String(id))"), "Patient deletion must remove its intake record");
assert(source.includes("const adime={},intake={}"), "Backup must include both ADIME and intake data");
assert(source.includes("hijriDayOffset:Number(localStorage.getItem(HIJRI_DAY_OFFSET_KEY)||0)"), "Backup must include the local Hijri adjustment");
assert(source.includes("لا يوجد توثيق ADIME محفوظ لهذه الحالة بعد."), "ADIME must clear when switching to a patient without a note");
assert(source.includes("function prepareNutriAssistReportLayout") && source.includes("function printNutriAssistPDF"), "Branded report and print pipeline must exist");
assert(source.includes("report.querySelectorAll('.na-report-sign').forEach(el=>el.remove())"), "Rebuilding a report must replace the previous signature without deleting the newly generated branded header");
assert(source.includes("report.insertBefore(header,report.firstChild)"), "The branded report header with doctor logo must be inserted before report content");
assert(source.includes("const safeCompareKeys = compareKeys.filter"), "Equation comparison must filter invalid age ranges");
assert(source.includes("(bmi > 27 ? 609 : 0)"), "Ireton-Jones spontaneous BMI threshold must be 27");
assert(source.includes("(options.burn ? 840 : 0)"), "Ireton-Jones burn coefficient must be 840");
assert(source.includes("معادلة Owen دُرست للرجال 18–82 سنة والنساء 18–65 سنة"), "Owen age ranges must be enforced");
assert(source.includes("معادلة Ireton–Jones مخصصة للبالغين"), "Ireton-Jones must be adult-only");
assert(source.includes("const safeCompareKeys = compareKeys.filter") && source.includes("ageYears > 78"), "Comparison list must respect equation age limits");
assert(!source.includes("f-ireton-obese"), "Manual obesity checkbox must not override the published BMI criterion");
assert(!source.includes("confirm("), "Legacy browser confirm() dialogs must not remain");
assert(source.includes("openConfirmDialog('مسح إجابات الاستبيان'"), "Questionnaire clearing must use the branded confirmation dialog");
assert(!source.includes("['wizard','profile','adime'].includes(screenId)") && !source.includes('body.na-workspace-student [data-nav="profile"]'), "Student must be able to access clinical workflows and patient files");

// Household serving display must hide gram-based labels without changing stored nutrient values.
const portionHelperStart = source.indexOf("function getFoodPatientPortion(food)");
const portionHelperEnd = source.indexOf("\n        function renderFoodDatabaseScreen()", portionHelperStart);
assert(portionHelperStart >= 0 && portionHelperEnd > portionHelperStart, "Household serving formatter missing");
const portionHelper = source.slice(portionHelperStart, portionHelperEnd);
const portionSandbox = {};
vm.createContext(portionSandbox);
vm.runInContext("function getFoodCategory(food){return food.category||'starches';}\n" + portionHelper + "\nthis.getFoodPatientPortion=getFoodPatientPortion;", portionSandbox);
assert.equal(portionSandbox.getFoodPatientPortion({title:"صدر دجاج مشوي",portion:"150 جم مطهو",category:"proteins"}),"قطعة بحجم راحة اليد تقريباً");
assert.equal(portionSandbox.getFoodPatientPortion({title:"أرز مطهو",portion:"100 جم",category:"starches"}),"نصف كوب مطبوخ تقريباً");
assert.equal(portionSandbox.getFoodPatientPortion({title:"زيت زيتون",portion:"14 جم",category:"fats"}),"ملعقة كبيرة تقريباً");
assert.equal(portionSandbox.getFoodPatientPortion({title:"بيض مسلوق",portion:"100 جم (حبتان)",category:"proteins"}),"حبتان");
assert.equal(portionSandbox.getFoodPatientPortion({title:"ملفوف أبيض",portion:"100 جم",category:"vegetables"}),"كوب خضروات أو طبق صغير");
assert.equal(portionSandbox.getFoodPatientPortion({title:"سردين معلب بالزيت مصفى",portion:"100 جم",category:"proteins"}),"قطعة بحجم راحة اليد تقريباً","Fish packed in oil must keep a protein household portion");
assert.equal(portionSandbox.getFoodPatientPortion({title:"عدس مطبوخ",portion:"100 جم",category:"legumes"}),"نصف كوب مطبوخ تقريباً","Legume portions must use a household measure");
assert.equal(portionSandbox.getFoodPatientPortion({title:"حنطة سوداء مطبوخة",portion:"100 جم",category:"starches"}),"نصف كوب مطبوخ أو شريحة حسب الصنف","Cooked starch portions must not fall back to an undefined generic measure");
const categoryStart = source.indexOf("const FOOD_CATEGORIES = [");
const categoryEnd = source.indexOf("];", categoryStart) + 2;
const categoryFnStart = source.indexOf("function getFoodCategory(food)");
const categoryFnEnd = source.indexOf("// Display household portions", categoryFnStart);
assert(categoryStart >= 0 && categoryEnd > categoryStart && categoryFnStart >= 0 && categoryFnEnd > categoryFnStart, "Food category rules must be present");
const categorySandbox = {};
vm.createContext(categorySandbox);
vm.runInContext(source.slice(categoryStart, categoryEnd) + "\n" + source.slice(categoryFnStart, categoryFnEnd) + "\nthis.getFoodCategory=getFoodCategory;", categorySandbox);
assert.equal(categorySandbox.getFoodCategory({title:"ملفوف أبيض",category:"vegetables"}),"vegetables");
assert.equal(categorySandbox.getFoodCategory({title:"ماء جوز الهند دون سكر",category:"beverages"}),"beverages");
assert.equal(categorySandbox.getFoodCategory({title:"بيض مسلوق",category:"proteins"}),"proteins");
assert.equal(categorySandbox.getFoodCategory({title:"شوفان مطبوخ بالماء",category:"starches",notes:"قيمة تقديرية؛ دون حليب أو سكر."}),"starches","Preparation notes must not reclassify oats as dairy");
assert.equal(categorySandbox.getFoodCategory({title:"بروكلي مطهو بالبخار",category:"vegetables",notes:"دون زيت."}),"vegetables","Preparation notes must not reclassify vegetables as fats");
assert.equal(categorySandbox.getFoodCategory({title:"موزاريلا",category:"dairy"}),"dairy","Mozzarella must not be classified as fruit because its name begins with موز");
assert.equal(categorySandbox.getFoodCategory({title:"عدس مطبوخ",category:"proteins"}),"legumes","Legumes must be separated from animal-protein foods");
assert.equal(categorySandbox.getFoodCategory({title:"سلتة يمنية",category:"proteins"}),"dishes","Composite Yemeni dishes must not be treated as a single protein ingredient");
assert.equal(categorySandbox.getFoodCategory({title:"زبدة فول سوداني",category:"fats"}),"fats","Peanut butter must remain in fats rather than legumes");

assert(source.includes("حصة منزلية (كوب / ملعقة / حبة / قطعة)"), "Custom food form must request a household serving");
assert(source.includes("getFoodPatientPortion(item)") && source.includes("getFoodPatientPortion(f)"), "Meal builder and picker must display household serving labels");
assert(source.includes("const sourceApproved = isNasaqFoodSourceVerified(item)") && source.includes("const foodSource = sourceApproved ? 'مصدر معتمد' : 'بانتظار التحقق من المصدر'"), "Food cards must distinguish approved sources from foods awaiting verification");
assert(source.includes("المصدر: ${escapeReportHtml(foodSource)}"), "Food source provenance must be visible and escaped in the food database");
assert(source.includes("لا تستخدم الوزن بالجرام في وصف الحصة"), "Custom food form must reject gram-based serving descriptions");
assert(source.includes("\\b(?:جم|غرام|جرام|كجم|كيلوجرام|g|kg)\\b/i.test(portion)"), "Custom food gram validation must use real word boundaries");
assert(source.includes("flex-wrap:nowrap") && source.includes("overflow-x:auto"), "Food category tabs must scroll horizontally");
assert(source.includes('id="food-db-category-heading"'), "Food list must show an items heading below category tabs");
for (const category of ["legumes","nuts","beverages","sweets"]) assert(source.includes("id:'" + category + "'"), "Missing food category " + category);
for (const id of ["usda_blueberries_raw","usda_raspberries_raw","usda_edamame_cooked","usda_tofu_firm","usda_kale_raw","usda_asparagus_cooked","usda_chia_dried","usda_flaxseed","usda_coconut_water"]) assert(source.includes(id), "Missing added food " + id);

// HTML structure and untrusted custom-food rendering regressions.
assert(!source.includes("\npt>\n"), "Stray malformed text must not remain in the document head");
assert(source.indexOf('<body ') < source.indexOf('id="developer-welcome"'), "Developer welcome overlay must be inside the body");
assert(source.includes('${escapeReportHtml(item.title)}') && source.includes('${escapeReportHtml(item.patientPortion)}') && source.includes("${escapeReportHtml(String(item.notes || '').replace(/المصدر:\\s*[^.]+\\.?/g, '').trim())}"), "Food title, patient portion, and notes must be escaped before rendering");
assert(source.includes('data-food-add=') && source.includes("cards.addEventListener('click'"), "Food cards must use delegated-safe data attributes and one container-level click listener");
assert(source.includes('role="status" aria-live="polite"'), "Interaction results must announce updates accessibly");
assert(source.includes(".app-screen select") && source.includes("background-image:url("), "App pickers must use the themed modern control system");
assert(source.includes("macros: { pPct: 20, cPct: 50, fPct: 30"), "Default macro distribution must match the manual's 20/50/30 reference pattern");
assert(source.includes("النمط المرجعي الأولي: بروتين 20% · كربوهيدرات 50% · دهون 30%"), "Macro reference pattern must be clearly identified as an initial pattern, not a universal clinical prescription");
assert(source.includes("id=\"nasaq-clinical-identity-v3\""), "New Nasaq clinical visual identity stylesheet must be present");
assert(source.includes("selectAccentColor(allowedAccents.includes(savedAccent) ? savedAccent : 'teal')"), "Unknown or missing accent must use teal as the automatic default while preserving saved selections");
assert(source.includes("const allowedAccents = ['teal','blue','indigo']"), "Only teal, blue, and indigo accents may be allowed");
assert(!source.includes("data-accent-btn=\"emerald\"") && !source.includes("data-accent-btn=\"ghazal\""), "Legacy accent buttons must be removed");
assert(source.includes("nasaqTasbeehSvg()") && source.includes("nasaqDailyIslamicDecorSvg(\"morning\")"), "Friday tasbeeh and daily Islamic lantern decorations must be present");
assert(source.includes('id="set-doctor-logo"') && source.includes('id="set-doctor-signature"'), "Optional clinician logo and signature controls must exist");
assert(source.includes("function saveDoctorBrandAsset(kind)") && source.includes("function clearDoctorBrandAsset(kind)"), "Clinician branding assets must be saveable and removable");
assert(source.includes("file.size > 12 * 1024 * 1024") && source.includes("image\\/(png|jpeg|webp)") && source.includes("createImageBitmap"), "Clinician branding uploads must validate type, 12 MB limit and large-image optimization");
assert(source.includes("doctorLogo") && source.includes("doctorSignature"), "Clinician branding must persist in the local profile");
assert(source.includes("na-report-doctor-logo") && source.includes("userProfile.doctorLogo"), "Optional clinician logo must be embedded in report header");
assert(source.includes("na-report-signature-image") && source.includes("userProfile.doctorSignature"), "Optional clinician signature must be embedded in report footer");



// The meal generator must not create a clinical-looking plan by random calorie scaling.
const smartPlanStart = source.indexOf("function applySmartMealPreset()");
const smartPlanEnd = source.indexOf("function saveConsultRecord()", smartPlanStart);
assert(smartPlanStart >= 0 && smartPlanEnd > smartPlanStart, "Smart meal generator boundaries missing");
const smartPlanSource = source.slice(smartPlanStart, smartPlanEnd);
assert(smartPlanSource.includes("buildNasaqDraftMealPlan") && smartPlanSource.includes("consult.popGroup!=='adult'") && smartPlanSource.includes("(consult.diseases||[]).length"), "Meal generation must use the deterministic exchange solver and block clinical cases outside its validated scope");
assert(smartPlanSource.includes("openConfirmDialog(") && smartPlanSource.includes("راجع كل صنف وكمية قبل الحفظ"), "Generated meal drafts must require clinician confirmation and explicit review");
assert(smartPlanSource.includes("isSourceVerified:food=>['exchange-pdf-listed','published-study-listed','yemeni-lab-study-listed','yemeni-bread-study-listed'].includes(food.sourceStatus)"), "Meal drafts must require an approved PDF or published regional source");
assert(!smartPlanSource.includes("Math.random()") && !smartPlanSource.includes("const scale="), "Random calorie scaling must not generate a meal plan");


assert(source.includes('id="nasaq-exchange-planner"'), "Exchange-based meal planner UI must exist");
for (const fn of ["exchangeNumericValue","getNasaqExchangeTargets","renderNasaqExchangePlanner","updateNasaqExchangePortion","calculateNasaqExchangeTotals"]) assert(source.includes("function "+fn+"("), "Missing exchange planner function "+fn);
assert(source.includes("FOOD_EXCHANGE_DB.find(g=>g.id===id)") && source.includes("milk_lowfat") && source.includes("meat_lean"), "Exchange planner must reuse existing reference exchange groups");
assert(source.includes("nasaq-exchange-meal-body") && source.includes("onchange=\"updateNasaqExchangePortion"), "Exchange portions must be editable for each meal");
assert(source.includes("توزيع يدوي من الأخصائي") && source.includes("مقارنة حسابية فقط"), "Exchange distribution must be manual and clearly distinguished from clinical approval");
assert(source.includes("fmt = value => value == null || !Number.isFinite(Number(value)) ? 'غير محدد'") || source.includes("formatExchangeTotal=value=>value===null||!Number.isFinite(value)?'غير محدد'"), "Printed exchange reports must display missing nutrient totals as undefined, not zero");

const exchangeBlockStart = source.indexOf("const NASAQ_EXCHANGE_PLAN_GROUPS=");
const exchangeBlockEnd = source.indexOf("function updateNasaqExchangeSummary()", exchangeBlockStart);
assert(exchangeBlockStart >= 0 && exchangeBlockEnd > exchangeBlockStart, "Exchange calculation block boundaries missing");
const exchangeHelpersSandbox = { consult: { calories: 2000, macros: { cG: 250, pG: 100, fG: 67 }, mealSlotEnabled: {} }, document: { getElementById: () => null }, showToast: () => {}, FOOD_EXCHANGE_DB: [
  {id:"starches",name:"نشويات",carbs:"15",protein:"2",fat:"0",cal:"68"},
  {id:"fruits",name:"فواكه",carbs:"15",protein:"0",fat:"0",cal:"60"},
  {id:"vegetables",name:"خضروات",carbs:"5",protein:"2",fat:"0",cal:"25"},
  {id:"milk_lowfat",name:"حليب",carbs:"12",protein:"8",fat:"2.5",cal:"100"},
  {id:"meat_lean",name:"لحوم قليلة الدهن",carbs:"0",protein:"7",fat:"3",cal:"55"},
  {id:"fats",name:"دهون",carbs:"0",protein:"0",fat:"5",cal:"45"}
] };
vm.createContext(exchangeHelpersSandbox);
vm.runInContext(source.slice(exchangeBlockStart, exchangeBlockEnd) + "\nthis.exchangeNumericValue=exchangeNumericValue;this.getNasaqExchangeNutrients=getNasaqExchangeNutrients;this.getNasaqExchangeTargets=getNasaqExchangeTargets;this.calculateNasaqExchangeQuotaTotal=calculateNasaqExchangeQuotaTotal;this.initializeNasaqExchangePlan=initializeNasaqExchangePlan;this.calculateNasaqExchangeTotals=calculateNasaqExchangeTotals;this.updateNasaqExchangePortion=updateNasaqExchangePortion;this.setNasaqExchangePlan=value=>{nasaqExchangePlan=value;};this.setNasaqExchangeQuota=(id,value)=>{nasaqExchangeQuota[id]=value;};this.getNasaqExchangePlan=()=>nasaqExchangePlan;", exchangeHelpersSandbox);
assert.deepEqual(JSON.parse(JSON.stringify(exchangeHelpersSandbox.exchangeNumericValue("1,5"))), {value:1.5,reported:true,range:false}, "Decimal comma must be parsed as a decimal, not two values");
assert.deepEqual(JSON.parse(JSON.stringify(exchangeHelpersSandbox.exchangeNumericValue("١٥٫٥"))), {value:15.5,reported:true,range:false}, "Arabic-Indic digits and decimal separator must parse");
assert.deepEqual(JSON.parse(JSON.stringify(exchangeHelpersSandbox.exchangeNumericValue("1,5–2,5"))), {value:2,reported:true,range:true}, "Decimal-comma ranges must average correctly");
assert.equal(exchangeHelpersSandbox.exchangeNumericValue("غير محدد").reported,false,"Unreported nutrient values must remain missing");
assert.deepEqual(JSON.parse(JSON.stringify(exchangeHelpersSandbox.exchangeNumericValue("—"))), {value:0,reported:true,range:false}, "A dash in the published exchange table represents zero/negligible content, not an unknown value");
exchangeHelpersSandbox.FOOD_EXCHANGE_DB[1].protein="—";exchangeHelpersSandbox.FOOD_EXCHANGE_DB[1].fat="—";
const fruitNutrients=exchangeHelpersSandbox.getNasaqExchangeNutrients(exchangeHelpersSandbox.FOOD_EXCHANGE_DB[1]);
assert.equal(fruitNutrients.missing.length,0,"Fruit exchange dashes in the reference manual must not exclude fruit from suggestions");
assert.equal(fruitNutrients.p,0,"Fruit exchange protein dash must count as zero");
assert.equal(fruitNutrients.f,0,"Fruit exchange fat dash must count as zero");
assert.equal(exchangeHelpersSandbox.exchangeNumericValue("").reported,false,"An empty nutrient field must remain unknown");
exchangeHelpersSandbox.setNasaqExchangePlan({starches:{breakfast:1.26,lunch:40,dinner:-2},fruits:{breakfast:1.5}});
exchangeHelpersSandbox.initializeNasaqExchangePlan();
let currentPlan=exchangeHelpersSandbox.getNasaqExchangePlan();
assert.equal(currentPlan.starches.breakfast,1.26,"Existing decimal portions must be preserved");
assert.equal(currentPlan.starches.lunch,40,"Valid user-entered portions must not be arbitrarily clamped to the old limit");
assert.equal(currentPlan.starches.dinner,null,"Negative legacy portions must remain unassigned");
assert.equal(currentPlan.starches.snack1,null,"New meal slots must remain blank until the specialist assigns a portion");
exchangeHelpersSandbox.FOOD_EXCHANGE_DB[0].protein="";
const missingPerServing=exchangeHelpersSandbox.getNasaqExchangeNutrients(exchangeHelpersSandbox.FOOD_EXCHANGE_DB[0]);
assert.equal(missingPerServing.p,null,"Missing per-serving nutrient values must render as undefined rather than zero");
exchangeHelpersSandbox.setNasaqExchangePlan(currentPlan);
currentPlan.starches={breakfast:1,snack1:0,lunch:0,snack2:0,dinner:0,snack3:0};
currentPlan.fruits={breakfast:0,snack1:0,lunch:0,snack2:0,dinner:0,snack3:0};
const incompleteTotals=exchangeHelpersSandbox.calculateNasaqExchangeTotals();
assert(incompleteTotals.missingByMetric.p.includes("نشويات"),"Missing protein value must be tracked against the affected metric");
assert.equal(incompleteTotals.p,null,"Missing protein must remain undefined instead of being converted to zero");
assert.equal(incompleteTotals.c,15,"Known carbohydrate values must still be calculated");
for(const servings of [1,3,5]){
 const quotaMath=exchangeHelpersSandbox.calculateNasaqExchangeQuotaTotal({c:30,p:5,f:2,cal:120,missing:[]},servings);
 assert.deepEqual(JSON.parse(JSON.stringify(quotaMath)),{c:30*servings,p:5*servings,f:2*servings,cal:120*servings},"Approved serving totals must multiply each per-serving nutrient exactly once for "+servings+" servings");
}
exchangeHelpersSandbox.FOOD_EXCHANGE_DB[0]={id:"starches",name:"نشويات",carbs:"30",protein:"5",fat:"2",cal:"120"};
exchangeHelpersSandbox.setNasaqExchangeQuota("starches",3);
exchangeHelpersSandbox.setNasaqExchangePlan({starches:{breakfast:1,lunch:2}});
const threeServingTotals=exchangeHelpersSandbox.calculateNasaqExchangeTotals();
assert.equal(threeServingTotals.cal,360,"A 1+2 meal allocation must total three servings, not multiply the approved quota twice");
assert.equal(threeServingTotals.c,90,"Three servings must total 90 g carbohydrate");
assert.equal(threeServingTotals.p,15,"Three servings must total 15 g protein");
assert.equal(threeServingTotals.f,6,"Three servings must total 6 g fat");
exchangeHelpersSandbox.consult.calories=null;
exchangeHelpersSandbox.consult.macros={targetsSet:true,cG:null,pG:undefined,fG:""};
const undefinedTargets=exchangeHelpersSandbox.getNasaqExchangeTargets();
assert.deepEqual(JSON.parse(JSON.stringify(undefinedTargets)),{cal:null,c:null,p:null,f:null},"Missing assessment targets must remain undefined, not zero");
exchangeHelpersSandbox.consult.calories=2000;
exchangeHelpersSandbox.consult.macros={targetsSet:false,cG:250,pG:100,fG:67};
exchangeHelpersSandbox.setNasaqExchangePlan({starches:{breakfast:1,lunch:0}});

exchangeHelpersSandbox.consult.mealSlotEnabled.breakfast=false;
assert.equal(exchangeHelpersSandbox.calculateNasaqExchangeTotals().c,0,"Disabled meal portions must not contribute to totals");
exchangeHelpersSandbox.consult.mealSlotEnabled.breakfast=true;
exchangeHelpersSandbox.setNasaqExchangeQuota("starches", 30);
assert.equal(exchangeHelpersSandbox.updateNasaqExchangePortion("starches","breakfast","1.25"),undefined,"Valid portion update should complete");
assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,1.25,"User-entered decimal portions must be preserved after re-render");
exchangeHelpersSandbox.updateNasaqExchangePortion("starches","breakfast","");
assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,null,"Clearing a portion must leave it unassigned, not turn it into a zero serving");
exchangeHelpersSandbox.updateNasaqExchangePortion("starches","breakfast","1");

assert(source.includes("Number(n.toFixed(3))"), "Exchange planner inputs must accept flexible numeric values");
assert(!source.includes('data-lucide="more-horizontal" class="w-4 h-4"></i><span>المزيد</span>'), "The redundant More button must be removed from top navigation");
for (const topic of ["bmi","activity","macros","equations","children","renal","diabetes","pregnancy","interactions","adime","reports","backup","learning","local-food-library","privacy"]) assert(source.includes("id:'"+topic+"'"), "Offline assistant topic missing: "+topic);

exchangeHelpersSandbox.updateNasaqExchangePortion("not-a-group","breakfast",1);
assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,1,"Unknown groups must not mutate the exchange plan");
exchangeHelpersSandbox.updateNasaqExchangePortion("starches","not-a-meal",1);
assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,1,"Unknown meal slots must not mutate the exchange plan");
exchangeHelpersSandbox.consult.mealSlotEnabled.breakfast=false;
exchangeHelpersSandbox.updateNasaqExchangePortion("starches","breakfast",2);
assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,1,"Disabled meal slots must reject manual edits");
exchangeHelpersSandbox.consult.mealSlotEnabled.breakfast=true;
for (const invalid of ["-0.5","30.5","not-a-number","Infinity"]) {
  exchangeHelpersSandbox.updateNasaqExchangePortion("starches","breakfast",invalid);
  assert.equal(exchangeHelpersSandbox.getNasaqExchangePlan().starches.breakfast,1,"Invalid portion input must not mutate the plan: "+invalid);
}



 // Restricted meal-draft generator: test the actual deterministic solver, not source strings alone.
const draftStart = source.indexOf("function buildNasaqDraftMealPlan(");
const draftEnd = source.indexOf("\n        function applySmartMealPreset()", draftStart);
assert(draftStart >= 0 && draftEnd > draftStart, "Meal draft solver boundaries missing");
const draftSandbox = {};
vm.createContext(draftSandbox);
vm.runInContext(source.slice(draftStart, draftEnd) + "\nthis.buildNasaqDraftMealPlan=buildNasaqDraftMealPlan;", draftSandbox);
const draftFoods = [
  {id:"rice",title:"أرز مطهو",portion:"حصة بدائل",category:"starches",cal:80,p:3,c:15,f:0.5,sourceStatus:"exchange-pdf-listed",notes:"بدائل.pdf؛ حصة نشويات"},
  {id:"chicken",title:"دجاج مشوي",portion:"30 جم",category:"proteins",cal:55,p:7,c:0,f:3,sourceStatus:"published-study-listed",notes:"مرجع منشور مطابق"},
];
const draftGroups = {
  starches:{name:"نشويات",categories:["starches"],nutrients:{cal:80,p:3,c:15,f:0.5}},
  meat_lean:{name:"لحوم قليلة الدهن",categories:["proteins"],nutrients:{cal:55,p:7,c:0,f:3}}
};
const draftInput = {
  targets:{cal:675,p:50,c:75,f:17.5},
  exchangePlan:{starches:{breakfast:2.5,lunch:2.5},meat_lean:{breakfast:2.5,lunch:2.5}},
  foods:draftFoods,
  activeSlots:[{id:"breakfast",label:"الإفطار"},{id:"lunch",label:"الغداء"}],
  groupData:draftGroups,
  classifyFood:food=>food.category,
  getPortion:food=>food.portion,
  isSourceVerified:food=>["exchange-pdf-listed","published-study-listed","yemeni-lab-study-listed","yemeni-bread-study-listed"].includes(food.sourceStatus)
};
const validDraft=draftSandbox.buildNasaqDraftMealPlan(draftInput);
assert.equal(validDraft.ok,true,"A feasible adult meal draft must be produced");
assert.equal(validDraft.meals.breakfast.length,2,"Breakfast draft must contain the allocated food groups");
assert.equal(validDraft.meals.lunch.length,2,"Lunch draft must contain the allocated food groups");
assert.equal(Math.round(validDraft.totals.cal),675,"Draft calories must follow the PDF exchange energy allocation");
assert.ok(validDraft.meals.breakfast.every(item=>item.sourceFoodId&&item.quantity>0&&item.portion),"Draft items must retain traceable food and portion metadata");
const exactBasisDraft=draftSandbox.buildNasaqDraftMealPlan({...draftInput,foods:draftFoods.map(food=>({...food,portion:"100 جم"})),getPortion:()=>"كوب منزلي تقديري"});
assert.equal(exactBasisDraft.ok,true,"A valid draft must remain generatable with a raw gram serving basis");
assert.ok(exactBasisDraft.meals.breakfast.every(item=>item.title.includes("100 جم")&&!item.title.includes("كوب منزلي تقديري")),"Generated meal quantities must scale the exact database serving basis, not an estimated household display");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,targets:{...draftInput.targets,p:0}}).ok,false,"Missing macro targets must block generation");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,exchangePlan:{starches:{breakfast:1},meat_lean:{breakfast:1}}}).ok,false,"Exchange energy far below the calorie target must block generation");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,foods:[]}).ok,false,"An empty food database must block generation");
const unverifiedDraft=draftSandbox.buildNasaqDraftMealPlan({...draftInput,foods:draftFoods.map(food=>({...food,notes:"تقدير منزلي",sourceStatus:"estimated"}))});
const lowProteinFoods=draftFoods.map(food=>food.id==="chicken"?{...food,p:1}:food);
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,foods:lowProteinFoods}).ok,false,"A draft with a macro deviation above 25% must be rejected");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,groupData:{...draftGroups,starches:{...draftGroups.starches,nutrients:{...draftGroups.starches.nutrients,f:NaN}}}}).ok,false,"Incomplete exchange nutrients must block generation");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,groupData:{...draftGroups,starches:{...draftGroups.starches,nutrients:{...draftGroups.starches.nutrients,missing:["p"]}}}}).ok,false,"Exchange values explicitly marked missing must block generation");
assert.equal(draftSandbox.buildNasaqDraftMealPlan({...draftInput,exchangePlan:{starches:{breakfast:4},meat_lean:{}}}).ok,false,"Impractical food portion quantities must block generation");
assert(source.includes("consult.popGroup!=='adult'") && source.includes("age>=65") && source.includes("(consult.diseases||[]).length"), "Meal generation must be restricted to healthy adults aged 18–64");
assert(source.includes("openConfirmDialog(") && source.includes("'إنشاء مسودة الوجبات تلقائياً'") && source.includes("'إنشاء المسودة'"), "Generated meals must require explicit confirmation before replacing the current plan");

// User-requested For You quote regressions.
assert(source.includes("وَأَنْ لَيْسَ لِلْإِنْسَانِ إِلَّا مَا سَعَى"), "For You must include requested quote: وأن ليس للإنسان إلا ما سعى");
assert(source.includes("لا تبحث عن الراحة وأنت في عُمر السعي."), "For You must include requested quote: لا تبحث عن الراحة، وأنت في عُمر السعي");
assert(source.includes("ينال المرء مقصده بالسعي، ولا ينال شيئًا بالتمني."), "For You must include requested quote: ينال المرء مقصدهُ بسعىٍ وليس ينال شيئاً  إن تمنى");
assert(source.includes("Don't give up!"), "For You must include requested quote: Don't give up");
assert(source.includes("قاوم ما تكره لتصل إلى ما تحب."), "For You must include requested quote: قاوم ما تكره لتصل إلى ما تُحب");
assert(source.includes("وما نيل المطالب بالتمني، ولكن تُؤخذ الدنيا غلابًا."), "For You must include requested quote: وما نيل المطالبِ بالتمني، ولكن تُأخذ الدُنيا غلاباً");
assert(source.includes("If I can dream it, I can do it."), "For You must include requested quote: If I can dream it , I can do it");
assert(source.includes("لو أن أحدكم همَّ بإزالة جبل، وهو واثق بالله لأزاله."), "For You must include requested quote: لو أن أحدكم هم بإزالة جبل، وهو واثق بالله لا زاله");
assert(source.includes("جهدٌ يُتعبك خيرٌ من فراغٍ يُفسدك."), "For You must include requested quote: جهد يتعبك خيراً من فراغٍ يُفسدك");
assert(source.includes("كن صاحب همة؛ لعل الله يحيي بك أمة."), "For You must include requested quote: كن صاحب همه لعل الله، يحيي بك أمة");
assert(source.includes("Follow your plan, not your mood."), "For You must include requested quote: Follow your plan not your mood");
assert(source.includes("ميدانك الأول نفسك."), "For You must include requested quote: ميدانك الأول نفسك");
assert(source.includes("وما سعى ساعٍ إلا بلغ."), "For You must include requested quote: وما سعى ساعٍ إلا بلغ");
assert(source.includes("Small steps, big change."), "For You must include requested quote: Small steps big change");
assert(source.includes("فالزم طريق السائرين إلى العلا."), "For You must include requested quote: فلزم طريق السائرين إلى العلا");
assert(source.includes("ولا تكن شابَّ البدن، أشيبَ الهمة."), "For You must include requested quote: ولا تكن شاب البدن أشيب الهمة");
assert(source.includes("وعن عمره فيما أفناه؟"), "For You must include requested quote: وعن عمره فيما أفناه");
assert(source.includes("لن يخوض أحدٌ معركتك؛ شمِّر وانزل."), "For You must include requested quote: لن يخوض أحد معركتك شمر وانزل");
assert(source.includes("داوِ التعب بالتعب."), "For You must include requested quote: داوي التعب بالتعب");
assert(source.includes("قاوم هواك تبلغ علاك."), "For You must include requested quote: قاوم هواك تبلغ علاك");
assert(source.includes("Life is a project of resistance."), "For You must include requested quote: Life is a project of resistance");
assert(source.includes("لا تبرح حتى تبلغ."), "For You must include requested quote: لا تبرح حتى تبلغ");
assert(source.includes("أقوى الناس من قوي على نفسه."), "For You must include requested quote: أقوى الناس من قوي على نفسه");
assert(source.includes("غنائم المرء تجاربه."), "For You must include requested quote: غنائم المرء تجاربه");
assert(source.includes("جهاد العشرين، ولا ندم الأربعين."), "For You must include requested quote: جهاد العشرين ولا ندم الأربعين");

assert(source.includes('function renderNasaqVisitExchangePlan(plan)') && source.includes('${renderNasaqVisitExchangePlan(v.exchangePlan)}'), 'Saved exchange distributions must be visible in patient visit history');
assert(source.includes('عرض توزيع البدائل المحفوظ') && source.includes('FOOD_EXCHANGE_DB.find(item => item.id === id)'), 'Patient visit exchange history must use the existing exchange database');
// Patient workflow and untrusted meal-data regressions.
assert(source.includes('escapePatientText(it.title)'), 'Meal item titles must be HTML-escaped before rendering');
assert(source.includes('Number(i.cal) || 0') && source.includes('Number(i.p) || 0') && source.includes('Number(i.c) || 0') && source.includes('Number(i.f) || 0'), 'Meal totals must normalize numeric values instead of concatenating imported strings');
assert(source.includes('exchangePlan: nasaqExchangePlan ? JSON.parse(JSON.stringify(nasaqExchangePlan)) : null'), 'Saved patient visits must preserve the exchange distribution');
assert(source.includes('function getNasaqLocalDateISO(date = new Date())') && source.includes('const today = getNasaqLocalDateISO();'), 'Visit dates must use the device local date rather than UTC date');
const localDateStart = source.indexOf('function getNasaqLocalDateISO(date = new Date())');
const localDateEnd = source.indexOf('function saveConsultRecord()', localDateStart);
assert(localDateStart >= 0 && localDateEnd > localDateStart, 'Local date helper must be available before visit persistence');
const localDateSandbox = {};
vm.createContext(localDateSandbox);
vm.runInContext(source.slice(localDateStart, localDateEnd) + '\nthis.getNasaqLocalDateISO=getNasaqLocalDateISO;', localDateSandbox);
assert.equal(localDateSandbox.getNasaqLocalDateISO({getFullYear:()=>2026,getMonth:()=>11,getDate:()=>10}), '2026-12-10', 'Local visit date must format local calendar components');

// Seven-feature educational and clinical learning suite regressions.

assert(source.includes('id="nasaq-advanced-learning-suite"'), "Advanced clinical learning suite must exist");
for (const fn of ["generateNasaqClinicalCase","checkNasaqClinicalCase","runNasaqAdvancedPlanAudit","startNasaqVirtualPatient","answerNasaqVirtualPatient","runNasaqEquationLab","searchNasaqLocalFoods","saveNasaqInstructorAssessment"]) assert(source.includes("function "+fn+"("), "Missing learning suite function "+fn);
assert(source.includes("const NASAQ_VIRTUAL_PATIENTS=[") && source.includes("NASAQ_VIRTUAL_PATIENTS[Math.floor(Math.random()*NASAQ_VIRTUAL_PATIENTS.length)]"), "Virtual patient scenarios must be available offline and varied");
assert(source.includes("computeBMRByEquation('mifflin'") && source.includes("computeBMRByEquation('harris_rev'"), "Equation lab must use the validated in-app equation functions");
assert(source.includes("foodsDB") && source.includes("nasaq-local-food-results"), "Local food search must use the on-device food database");
assert(source.includes("nasaq_instructor_assessments_v1") && source.includes("max:8"), "Instructor rubric must persist a transparent local score");
assert(source.includes("لا يراجع تشخيص المرض") && source.includes("لا تُعد تشخيصاً أو اعتماداً سريرياً"), "Learning suite must clearly distinguish arithmetic checks from clinical approval");
assert(source.includes("renderNasaqPatientContinuity(p)") && source.includes("nasaq-patient-trend"), "Patient progress tracking must remain wired to patient records");
assert(source.includes("if (!Array.isArray(patient.visits)) patient.visits = [];"), "Legacy patient records without a visits array must be safely upgraded before saving");
assert(source.includes(".filter(v=>Number.isFinite(Number(v.weight))&&Number(v.weight)>0).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')))"), "Patient weight trends must be chronological rather than insertion-order dependent");

assert(source.includes("function getNasaqLocalDateISO(date = new Date())") && source.includes("const today=getNasaqLocalDateISO();"), "Appointment and visit dates must use the device local date rather than UTC date");


// Instructor rubric must reject malformed, duplicate, missing and out-of-range scores.
const instructorFnStart=source.indexOf("function saveNasaqInstructorAssessment()");
const instructorFnEnd=source.indexOf("\n        function getNasaqReportTemplate()",instructorFnStart);
assert(instructorFnStart>=0&&instructorFnEnd>instructorFnStart,"Instructor assessment function boundaries missing");
const instructorFn=source.slice(instructorFnStart,instructorFnEnd);
function runInstructorAssessment(fields,notes="") {
  const store={nasaq_instructor_assessments_v1:"[]"};
  const host={textContent:""};
  const root={querySelectorAll:()=>fields.map(([key,value])=>({dataset:{rubric:key},value}))};
  const sandbox={
    document:{getElementById:id=>id==="nasaq-instructor-rubric"?root:id==="nasaq-instructor-result"?host:{value:notes}},
    localStorage:{getItem:key=>store[key]??null,setItem:(key,value)=>{store[key]=value;}},
    Date
  };
  vm.createContext(sandbox);
  vm.runInContext(instructorFn+"\nthis.saveNasaqInstructorAssessment=saveNasaqInstructorAssessment;",sandbox);
  sandbox.saveNasaqInstructorAssessment();
  return {host,store};
}
const rubricFields=[["intake","2"],["math","1"],["reasoning","2"],["safety","1"]];
const validRubric=runInstructorAssessment(rubricFields,"مراجعة جيدة");
const savedRubric=JSON.parse(validRubric.store.nasaq_instructor_assessments_v1);
assert.equal(savedRubric.length,1,"Valid instructor rubric must save one record");
assert.equal(savedRubric[0].total,6,"Instructor score must sum four validated criteria");
assert.equal(savedRubric[0].max,8,"Instructor rubric maximum must be eight");
for(const badFields of [
  [["intake","3"],["math","1"],["reasoning","2"],["safety","1"]],
  [["intake","1"],["intake","1"],["reasoning","2"],["safety","1"]],
  [["intake","1"],["math","1"],["reasoning","2"]],
  [["intake","1"],["math","1"],["reasoning","2"],["unknown","1"]]
]) {
  const bad=runInstructorAssessment(badFields);
  assert.equal(JSON.parse(bad.store.nasaq_instructor_assessments_v1).length,0,"Invalid instructor rubric must not be saved");
  assert.match(bad.host.textContent,/تعذر الحفظ/,"Invalid rubric must show a clear validation message");
}
const longNotes=runInstructorAssessment(rubricFields,"x".repeat(2001));
assert.equal(JSON.parse(longNotes.store.nasaq_instructor_assessments_v1).length,0,"Overlong instructor notes must not be saved");


// Patient visit persistence must be atomic: failed storage writes cannot mutate live state or claim success.
const patientSaveStart=source.indexOf("function saveConsultRecord()");
const patientSaveEnd=source.indexOf("\n\n        const NUTRIASSIST_FILES_PLUGIN",patientSaveStart);
assert(patientSaveStart>=0&&patientSaveEnd>patientSaveStart,"Patient save function boundaries missing");
const patientSaveFn=source.slice(patientSaveStart,patientSaveEnd);
function runPatientSave({initialDB,storageFails=false,patientId=null}) {
  const calls={toasts:[],profile:[],kpis:0,backups:0,stored:null};
  const sandbox={
    consult:{name:"مريض اختبار",phone:"777",gender:"male",age:30,ageUnit:"years",height:175,weight:70,calories:1800,macros:{pG:90,cG:200,fG:60},diseases:[],customDiseases:[],meals:{breakfast:[]},mealSlotEnabled:{breakfast:true},patientId},
    nasaqExchangePlan:{starches:{breakfast:1}},
    nasaqExchangeQuota:{milk_lowfat:1},
    getNasaqExchangeDistributionAudit:()=>({complete:false,valid:true,issues:[]}),
    updateNasaqExchangeSummary:()=>{},
    showNasaqExchangePage:()=>{},
    clinicDB:initialDB,
    DB_KEY:"patients",
    getNasaqLocalDateISO:()=>"2026-12-11",
    localStorage:{setItem:(key,value)=>{if(storageFails)throw new Error("quota exceeded");calls.stored={key,value};}},
    saveAutomaticBackup:()=>{calls.backups++;},
    updateKPIs:()=>{calls.kpis++;},
    showToast:(message,type)=>calls.toasts.push({message,type}),
    viewPatientProfile:id=>calls.profile.push(id),
    console:{error:()=>{}},
    Date
  };
  vm.createContext(sandbox);
  vm.runInContext(patientSaveFn+"\nthis.saveConsultRecord=saveConsultRecord;",sandbox);
  const result=sandbox.saveConsultRecord();
  return {result,calls,db:sandbox.clinicDB,patientId:sandbox.consult.patientId};
}
const failedPatientSave=runPatientSave({initialDB:{patients:[]},storageFails:true});
assert.equal(failedPatientSave.result,false,"Failed patient persistence must return false");
assert.equal(failedPatientSave.db.patients.length,0,"Failed persistence must not mutate the live patient database");
assert.equal(failedPatientSave.patientId,null,"Failed new-patient save must not assign a phantom patient ID");
assert.equal(failedPatientSave.calls.profile.length,0,"Failed persistence must not open a patient profile");
assert.equal(failedPatientSave.calls.toasts.at(-1).type,"error","Failed persistence must show an error");
const successfulNewPatient=runPatientSave({initialDB:{patients:[]}});
assert.equal(successfulNewPatient.result,true,"Valid new-patient visit must save");
assert.equal(successfulNewPatient.db.patients.length,1,"Successful new-patient save must add exactly one patient");
assert.equal(successfulNewPatient.db.patients[0].visits.length,1,"New patient must start with the saved visit");
assert.equal(successfulNewPatient.db.patients[0].visits[0].exchangeQuota.milk_lowfat,1,"Patient visit must preserve the manually approved serving quota");
assert.equal(successfulNewPatient.calls.profile[0],successfulNewPatient.patientId,"Successful save must open the persisted patient profile");
const existingPatient={id:"existing-1",name:"مريض سابق",visits:[{date:"2026-12-01",weight:71}]};
const successfulFollowUp=runPatientSave({initialDB:{patients:[existingPatient]},patientId:"existing-1"});
assert.equal(successfulFollowUp.db.patients.length,1,"Follow-up must not duplicate an existing patient");
assert.equal(successfulFollowUp.db.patients[0].visits.length,2,"Follow-up must append one visit");
assert.equal(existingPatient.visits.length,1,"Follow-up must not mutate the previous in-memory database object");


// Backup restore must validate the complete payload before mutation and roll back storage failures.
const backupFnStart=source.indexOf("function validateNutriAssistBackup(backup)");
const backupFnEnd=source.indexOf("\n        async function saveAutomaticBackup()",backupFnStart);
assert(backupFnStart>=0&&backupFnEnd>backupFnStart,"Backup validation/apply function boundaries missing");
const backupFn=source.slice(backupFnStart,backupFnEnd);
function runBackupApply({backup,failAt=0,initial={}}) {
  let writes=0,failed=false;
  const storage={...initial};
  storage.getItem=function(key){return Object.prototype.hasOwnProperty.call(this,key)?this[key]:null;};
  storage.setItem=function(key,value){writes++;if(failAt&&writes===failAt&&!failed){failed=true;throw new Error("quota exceeded");}this[key]=String(value);};
  storage.removeItem=function(key){delete this[key];};
  const sandbox={localStorage:storage,DB_KEY:"patients",FOODS_KEY:"foods",HIJRI_DAY_OFFSET_KEY:"hijri",clinicDB:{patients:[{id:"old",name:"قديم"}]},foodsDB:[{id:"old-food",title:"قديم"}],console:{error:()=>{}}};
  vm.createContext(sandbox);
  vm.runInContext(backupFn+"\nthis.validateNutriAssistBackup=validateNutriAssistBackup;this.applyNutriAssistBackup=applyNutriAssistBackup;",sandbox);
  let error=null;
  try{sandbox.applyNutriAssistBackup(backup);}catch(e){error=e;}
  return {sandbox,storage,error};
}
const validBackup={app:"NutriAssist",format:"nutriassist-backup",version:2,patients:{patients:[{id:"p1",name:"مريض",visits:[]}]},foods:[{id:"f1",title:"تفاح",cal:52}],adime:{"nutriassist_adime_p1":"{}"},intake:{"nutriassist_intake_p1":"{}"},hijriDayOffset:0};
const appliedBackup=runBackupApply({backup:validBackup,initial:{patients:"old-db",foods:"old-foods",hijri:"1",nutriassist_adime_old:"old-note"}});
assert.equal(appliedBackup.error,null,"Valid backup must apply");
assert.equal(JSON.parse(appliedBackup.storage.patients).patients[0].id,"p1","Patient database must be replaced by the backup");
assert.equal(appliedBackup.storage.nutriassist_adime_p1,"{}","ADIME notes must restore");
assert.equal(appliedBackup.storage.nutriassist_adime_old,undefined,"Old patient notes must be removed after a successful restore");
assert.equal(appliedBackup.sandbox.clinicDB.patients[0].id,"p1","Live patient database must update only after storage succeeds");
const invalidBackup=runBackupApply({backup:{...validBackup,patients:{patients:[{id:"p1",name:"مريض"},{id:"p1",name:"مكرر"}]}},initial:{patients:"old-db",foods:"old-foods",hijri:"1"}});
assert.ok(invalidBackup.error,"Duplicate patient IDs must invalidate a backup");
assert.equal(invalidBackup.storage.patients,"old-db","Invalid backup must not mutate stored patient data");
assert.equal(invalidBackup.sandbox.clinicDB.patients[0].id,"old","Invalid backup must not mutate live patient data");
const rollbackBackup=runBackupApply({backup:validBackup,failAt:2,initial:{patients:"old-db",foods:"old-foods",hijri:"1",nutriassist_adime_old:"old-note"}});
assert.ok(rollbackBackup.error,"Storage failure must abort backup restore");
assert.equal(rollbackBackup.storage.patients,"old-db","Rollback must restore the prior patient database");
assert.equal(rollbackBackup.storage.foods,"old-foods","Rollback must restore the prior food database");
assert.equal(rollbackBackup.storage.hijri,"1","Rollback must restore the prior Hijri setting");
assert.equal(rollbackBackup.storage.nutriassist_adime_old,"old-note","Rollback must restore prior patient notes");
assert.equal(rollbackBackup.storage.nutriassist_adime_p1,undefined,"Rollback must remove partially imported notes");
assert.equal(rollbackBackup.sandbox.clinicDB.patients[0].id,"old","Failed restore must not mutate live patient database");


// Phase 3: floating doctor remains a full, draggable character, only more compact.
assert(source.includes("width:39px!important;height:52px!important;min-width:39px!important;min-height:52px!important"), "Floating assistant must use the compact footprint");
assert(source.includes("function getNasaqMoonShadowOffset(hijriDay, monthLength = 30)") && source.includes("getNasaqHijriMonthLength(getHijriReferenceDate(now))"), "Moon phase must scale across the actual 29/30-day Hijri month");
const moonPhaseStart=source.indexOf("function getNasaqMoonShadowOffset(");
const moonPhaseEnd=source.indexOf("\n        function getNasaqHijriMonthLength",moonPhaseStart);
assert(moonPhaseStart>=0&&moonPhaseEnd>moonPhaseStart,"Moon phase helper boundaries missing");
const moonPhaseSandbox={};vm.createContext(moonPhaseSandbox);
vm.runInContext(source.slice(moonPhaseStart,moonPhaseEnd)+"\nthis.getNasaqMoonShadowOffset=getNasaqMoonShadowOffset;",moonPhaseSandbox);
assert.equal(moonPhaseSandbox.getNasaqMoonShadowOffset(1,29),0,"New moon must start dark");
assert.equal(moonPhaseSandbox.getNasaqMoonShadowOffset(15,29),-56,"Full moon must reach maximum waxing illumination");
assert.equal(moonPhaseSandbox.getNasaqMoonShadowOffset(16,29),52,"Waning phase must begin near full moon");
assert.equal(moonPhaseSandbox.getNasaqMoonShadowOffset(29,29),0,"A 29-day Hijri month must finish at new moon");
assert.equal(moonPhaseSandbox.getNasaqMoonShadowOffset(30,30),0,"A 30-day Hijri month must finish at new moon");
assert(source.includes("window.lucide.createIcons({ root: tabs })") && source.includes("window.lucide.createIcons({ root: cards })") && source.includes("cards.dataset.foodActionsBound") && source.includes("foodDbVisibleLimit += 36") && source.includes("list.slice(0, foodDbVisibleLimit)"), "Food screen must scope icon rendering and use one delegated action listener");
assert(source.includes("const femaleRobotMarkup=") && source.includes("#ff75b7") && source.includes("const maleRobotMarkup="), "Female bow/hair and male hairstyle variants must remain available");
assert(source.includes("na-assistant-full-robot") && source.includes("touch-action:none!important"), "Compact assistant must retain its full-body artwork and drag interaction");
assert(source.includes("openAssistant") || source.includes("openNasaqAssistant") || source.includes("nasaq-offline-assistant-panel"), "Assistant chat panel must remain present");

// Date refresh: midnight timer plus foreground/resume events must refresh all date-derived greeting content.
assert(source.includes("function getNasaqLocalDayKey(date)"), "A stable local-day key helper must exist");
assert(source.includes("function refreshNasaqDateIfNeeded(reason)"), "Date refresh must compare the current local day with the last rendered day");
assert(source.includes("new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,2)"), "Midnight refresh must target the next local day without changing Hijri conversion");
assert(source.includes("document.addEventListener('visibilitychange'") && source.includes("document.addEventListener('resume'") && source.includes("window.addEventListener('focus'") && source.includes("window.addEventListener('pageshow'"), "Date refresh must recover after backgrounding, native resume and page restoration");
assert(source.includes("getHijriReferenceDate(now)") && source.includes("gregorian-date-display") && source.includes("detectAutomaticOccasion(now)") && source.includes("greeting-title"), "Date refresh must continue updating Hijri/Gregorian dates, weekday, greeting and occasion through the existing renderer");

const dayKeyStart=source.indexOf("function getNasaqLocalDayKey(date)");
const dayKeyEnd=source.indexOf("\n        function refreshNasaqDateIfNeeded",dayKeyStart);
assert(dayKeyStart>=0&&dayKeyEnd>dayKeyStart,"Local-day helper boundaries missing");
const dayKeyFn=source.slice(dayKeyStart,dayKeyEnd);
const dateSandbox={Date};
vm.createContext(dateSandbox);
vm.runInContext(dayKeyFn+"\nthis.getNasaqLocalDayKey=getNasaqLocalDayKey;",dateSandbox);
assert.equal(dateSandbox.getNasaqLocalDayKey(new Date(2026,11,21,23,59,59)),"2026-12-21","Local day key must remain on the current day before midnight");
assert.equal(dateSandbox.getNasaqLocalDayKey(new Date(2026,11,22,0,0,2)),"2026-12-22","Local day key must advance immediately after midnight");
assert.equal(dateSandbox.getNasaqLocalDayKey(new Date(2027,0,1,0,0,2)),"2027-01-01","Local day key must handle month/year rollover");


// Pediatric and adult fluid requirements must use separate equations.
const fluidStart=source.indexOf("function calculateNasaqFluidRequirement(");
const fluidEnd=source.indexOf("function calculateAndNext(",fluidStart);
assert(fluidStart>=0&&fluidEnd>fluidStart,"Separate fluid requirement helper must exist before the calculation flow");
const fluidFn=source.slice(fluidStart,fluidEnd).trim();
const fluidSandbox={};vm.createContext(fluidSandbox);
vm.runInContext(fluidFn+"\nthis.calculateNasaqFluidRequirement=calculateNasaqFluidRequirement;",fluidSandbox);
const fluid=fluidSandbox.calculateNasaqFluidRequirement;
assert.equal(fluid(5,1,"pediatric").totalMl,500,"A 5 kg child must use 100 mL/kg/day");
assert.equal(fluid(15,5,"pediatric").totalMl,1250,"A 15 kg child must use 1000 + 50 mL/kg above 10 kg");
assert.equal(fluid(30,10,"pediatric").totalMl,1700,"A 30 kg child must use 1500 + 20 mL/kg above 20 kg");
assert.equal(fluid(70,30,"adult").totalMl,2310,"An adult must use the separate 33 mL/kg estimate");
assert.equal(fluid(70,30,"adult").method,"adult_33_ml_kg","Adult calculation must be identified as adult method");
assert.equal(fluid(30,10,"pediatric").method,"pediatric_holliday_segar","Pediatric calculation must be identified as Holliday-Segar");
assert.equal(fluid(-1,5,"pediatric").totalMl,null,"Invalid weight must not produce a fluid estimate");
assert(source.includes("fluidCalculation.methodLabel") && source.includes("consult.fluidsMethod"),"Fluid method must be displayed and retained with the consultation");
assert(!source.includes("let totalMl = weight <= 10 ? weight * 100"),"The old mixed pediatric/adult fluid formula must be removed");

// Friday tasbeeh must have one static starting marker, not a second highlighted first bead.
assert(source.includes("na-misbaha-imam"),"Friday tasbeeh must retain its Imam/start marker");
assert(!source.includes("i===0?'#F4D58B'") && !source.includes("i===0?' na-misbaha-first'"),"The first loop bead must not create a second highlighted start");

// WHO BMI-for-age Z-score is already implemented and must stay connected to the BMI result.
assert(source.includes('id="nasaq-who-growth-data"') && source.includes("data.who2006") && source.includes("data.who2007"),"WHO 2006 and 2007 growth reference datasets must remain available");
assert(source.includes("calculateNasaqWhoZScore(whoBmi,ageMonths,sex,'bmi')"),"Pediatric BMI must be converted to WHO BMI-for-age Z-score");
assert(source.includes("classifyNasaqWhoBmi(bmiz,ageMonths)") && source.includes("bmiTag.textContent=status.label"),"Pediatric BMI result must be classified from Z-score and shown in the BMI result");
