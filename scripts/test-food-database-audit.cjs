const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("correct-source.html", "utf8");
const start = source.indexOf("const DEFAULT_FOODS = [");
const end = source.indexOf("];", start);
assert(start >= 0 && end > start, "Default food database boundaries missing");
const foods = new Function(source.slice(start, end + 2) + "; return DEFAULT_FOODS;")();
const statusStart = source.indexOf("DEFAULT_FOODS.forEach(food => {", end + 2);
const statusEnd = source.indexOf("const MEAL_SLOTS", statusStart);
assert(statusStart >= 0 && statusEnd > statusStart, "Food provenance classification block missing");
vm.runInNewContext(source.slice(statusStart, statusEnd), { DEFAULT_FOODS: foods });
assert.equal(foods.length, 387, "Unexpected default food record count");
assert(foods.every(food => food && food.id && food.title && food.category), "Every default food must have an explicit category and identity");
assert.equal(new Set(foods.map(food => food.id)).size, foods.length, "Food IDs must be unique");
for (const food of foods) {
  for (const key of ["cal", "p", "c", "f"]) assert(Number.isFinite(Number(food[key])) && Number(food[key]) >= 0, food.id + " has invalid " + key);
  assert(["reference-listed","exchange-pdf-listed","published-study-listed","claimed-lab-analysis","yemeni-lab-study-listed","yemeni-bread-study-listed","estimated","unverified"].includes(food.sourceStatus), food.id + " must have a provenance status");
}
const counts = {};
for (const food of foods) counts[food.sourceStatus] = (counts[food.sourceStatus] || 0) + 1;
assert.equal(counts["reference-listed"], 111, "USDA source labels must remain separately counted");
assert.equal(counts["exchange-pdf-listed"], 87, "Badail PDF exchange servings must be separately counted");
const egg = foods.find(food => food.id === "f1");
assert.equal(egg.title, "بيضة مسلوقة متوسطة");
assert.equal(egg.portion, "بيضة واحدة متوسطة");
assert.deepEqual([egg.cal, egg.p, egg.c, egg.f], [75, 7, 0, 5], "One egg must use the medium-fat meat exchange values in بدائل.pdf page 15");
assert.match(egg.notes, /بدائل\.pdf، صفحة 15/);
const fruitExchangeStart = source.indexOf("const FOOD_EXCHANGE_DB");
const fruitExchangeEnd = source.indexOf("];", fruitExchangeStart);
const fruitExchangeSandbox = {};
vm.runInNewContext(source.slice(fruitExchangeStart, fruitExchangeEnd + 2) + "\nthis.FOOD_EXCHANGE_DB=FOOD_EXCHANGE_DB;", fruitExchangeSandbox);
assert.deepEqual(JSON.parse(JSON.stringify(fruitExchangeSandbox.FOOD_EXCHANGE_DB.find(group => group.id === "fruits").items.find(item => item[0] === "تمر طازج متوسط الحجم"))), ["تمر طازج متوسط الحجم", "3 حبات"], "Fresh date serving must match بدائل.pdf page 7");

const scalerStart = source.indexOf("function isNasaqFoodSourceVerified(");
const scalerEnd = source.indexOf("\n        function pickPresetFood", scalerStart);
assert(scalerStart >= 0 && scalerEnd > scalerStart, "Central food-portion scaler must exist");
const scalerSandbox = {};
vm.runInNewContext(source.slice(scalerStart, scalerEnd) + "\nthis.scaleNasaqFoodPortion=scaleNasaqFoodPortion;", scalerSandbox);
assert.deepEqual(JSON.parse(JSON.stringify(scalerSandbox.scaleNasaqFoodPortion(egg, 1))), {ok:true,quantity:1,nutrients:{cal:75,p:7,c:0,f:5}}, "One egg must calculate as one complete portion");
assert.deepEqual(JSON.parse(JSON.stringify(scalerSandbox.scaleNasaqFoodPortion(egg, 2))), {ok:true,quantity:2,nutrients:{cal:150,p:14,c:0,f:10}}, "Two eggs must scale every nutrient exactly twice");
assert.equal(scalerSandbox.scaleNasaqFoodPortion({...egg,cal:null}, 1).ok, false, "Missing calories must not silently become zero");
assert.equal(scalerSandbox.scaleNasaqFoodPortion(foods.find(food => food.id === "f2"), 1).reason, "unverified-source", "USDA-only entries must not be accepted while awaiting approved regional-source verification");
const mulwah = foods.find(food => food.id === "ye_malawah");
assert.deepEqual([mulwah.cal,mulwah.p,mulwah.c,mulwah.f],[302.08,9.987,56.713,3.92], "Mulwah must use the measured C1 Yemen bread sample");
assert.match(mulwah.notes,/10\.1155\/2009\/975960/);
const branMulwah = foods.find(food => food.id === "ye_mulwah_bran");
assert.deepEqual([branMulwah.cal,branMulwah.p,branMulwah.c,branMulwah.f],[290.29,11.39,51.8,4.17]);
const pdfApple = foods.find(food => food.id === "pdf_exchange_fruits_1");
assert.deepEqual([pdfApple.cal,pdfApple.p,pdfApple.c,pdfApple.f],[60,0,15,0], "Fruit exchange must use the exact PDF serving values");
const pdfVeg = foods.find(food => food.id === "pdf_exchange_vegetables_1");
assert.deepEqual([pdfVeg.cal,pdfVeg.p,pdfVeg.c,pdfVeg.f],[25,2,5,0]);
const pdfMilk = foods.find(food => food.id === "pdf_exchange_milk_lowfat_1");
assert.deepEqual([pdfMilk.cal,pdfMilk.p,pdfMilk.c,pdfMilk.f],[120,8,12,5]);
const pdfFat = foods.find(food => food.id === "pdf_exchange_fats_1");
assert.deepEqual([pdfFat.cal,pdfFat.p,pdfFat.c,pdfFat.f],[45,0,0,5]);


assert.equal(counts["published-study-listed"], 94, "Published Jordanian study labels must remain separately counted");
assert.equal(counts["claimed-lab-analysis"] || 0, 0, "Unverified lab-analysis claims must remain separately counted");
assert.equal(counts["yemeni-lab-study-listed"], 5, "Five Yemeni lab-study foods must be verified by DOI");
assert.equal(counts["yemeni-bread-study-listed"], 12, "Yemeni bread study samples must be counted separately");
const jordanianVisible = foods.filter(food => food.category === "jordanian" && !food.hiddenFromPicker);
const jordanianHidden = foods.filter(food => food.category === "jordanian" && food.hiddenFromPicker);
assert.equal(jordanianVisible.length, 80, "All 80 Jordanian Table 1 dishes must be available exactly once");
assert.equal(jordanianHidden.length, 14, "Duplicate Jordanian records must remain hidden for backward compatibility");
assert(jordanianVisible.every(food => food.notes.includes("Bawadi et al. (2009)") && food.notes.includes("Table 1")), "Every visible Jordanian dish must cite the exact 2009 Table 1 source");
for (const id of ["jo_godrit_gader","jo_gras_el_eid","jo_kraizh","jo_lafet_ilkateeb","jo_layaly_libnan","jo_lazageat","jo_lazy_cake","jo_mabrosheh","jo_mraddad","jo_oshil_saraya","jo_smsmieh","jo_jibneh_bayda_makli","jo_khubz_shrak","jo_magdoos","jo_salatat_elit","jo_salatat_farfahina","jo_salatat_khass","jo_shawarma_chicken_2","jo_shawarma_beef_2"]) assert(foods.some(food => food.id === id), "Missing Jordanian Table 1 item " + id);

assert.equal(counts.estimated, 52, "Estimated foods must remain explicitly identified");
assert.equal(counts.unverified, 26, "Unverified foods must remain explicitly identified");

const generatorStart = source.indexOf("function buildNasaqDraftMealPlan(");
const generatorEnd = source.indexOf("\n        function applySmartMealPreset()", generatorStart);
assert(generatorStart >= 0 && generatorEnd > generatorStart, "Meal draft generator boundaries missing");
const generator = source.slice(generatorStart, generatorEnd);
assert(generator.includes("typeof isSourceVerified!=='function' || !isSourceVerified(food)"), "Meal generator must fail closed without a food source verifier");
assert(generator.includes("food.hiddenFromPicker"), "Hidden duplicate records must not enter meal generation");
assert(source.includes("f.hiddenFromPicker") && source.includes("!x.item.hiddenFromPicker"), "Hidden duplicate records must not appear in food search or database list");
assert(source.includes("السعرات غير معتمدة من المرجع"), "Unverified food calories must not be displayed as trusted values");
assert(source.includes("isSourceVerified:food=>['exchange-pdf-listed','published-study-listed','yemeni-lab-study-listed','yemeni-bread-study-listed'].includes(food.sourceStatus)"), "Meal generator must use only approved PDF and published regional sources");

const manifest = JSON.parse(fs.readFileSync("docs/food-database-review-queue.json", "utf8"));
assert.equal(manifest.recordCount, foods.length, "Review queue must cover every food");
assert.equal(manifest.statusCounts["exchange-pdf-listed"], 87);
assert.equal(manifest.statusCounts["published-study-listed"], 94);
assert.equal(manifest.statusCounts["estimated"], 52);
assert.equal(manifest.statusCounts["unverified"], 26);
assert.equal(manifest.statusCounts["yemeni-bread-study-listed"], 12);
assert.equal(manifest.statusCounts["yemeni-lab-study-listed"], 5);
assert.equal(manifest.statusCounts["usda-fdc-id-listed"], 19, "Review queue must count explicit FDC identifiers");
assert.equal(manifest.statusCounts["usda-source-label-no-fdc-id"], 92, "Review queue must distinguish USDA labels without FDC identifiers");
console.log("Food database integrity and provenance gates passed; scientific item-by-item verification remains open.");
