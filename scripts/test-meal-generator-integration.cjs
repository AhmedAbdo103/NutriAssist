const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const source = fs.readFileSync("correct-source.html", "utf8");
const foodsStart = source.indexOf("const DEFAULT_FOODS = [");
const foodsEnd = source.indexOf("];", foodsStart);
assert(foodsStart >= 0 && foodsEnd > foodsStart, "Default food database not found");
const foods = new Function(source.slice(foodsStart, foodsEnd + 2) + "; return DEFAULT_FOODS;")();
const statusStart = source.indexOf("DEFAULT_FOODS.forEach(food => {", foodsEnd + 2);
const statusEnd = source.indexOf("const MEAL_SLOTS", statusStart);
assert(statusStart >= 0 && statusEnd > statusStart, "Food provenance classifier not found");
vm.runInNewContext(source.slice(statusStart, statusEnd), { DEFAULT_FOODS: foods });

const solverStart = source.indexOf("function buildNasaqDraftMealPlan(");
const solverEnd = source.indexOf("\n        function applySmartMealPreset()", solverStart);
assert(solverStart >= 0 && solverEnd > solverStart, "Meal solver not found");
const buildDraft = new Function(source.slice(solverStart, solverEnd) + "; return buildNasaqDraftMealPlan;")();

const exchangePlan = {
  starches: { breakfast: 1 },
  fruits: { breakfast: 1 },
  vegetables: { breakfast: 1 },
  milk_lowfat: { breakfast: 1 },
  meat_lean: { breakfast: 1 },
  fats: { breakfast: 1 }
};
const groupData = {
  starches: { name: "النشويات", categories: ["starches"], nutrients: { cal: 80, p: 3, c: 15, f: 0.5, missing: [] } },
  fruits: { name: "الفواكه", categories: ["fruits"], nutrients: { cal: 60, p: 0, c: 15, f: 0, missing: [] } },
  vegetables: { name: "الخضروات", categories: ["vegetables"], nutrients: { cal: 25, p: 2, c: 5, f: 0, missing: [] } },
  milk_lowfat: { name: "حليب منخفض الدسم", categories: ["dairy"], nutrients: { cal: 120, p: 8, c: 12, f: 5, missing: [] } },
  meat_lean: { name: "لحوم قليلة الدهون", categories: ["proteins", "legumes"], nutrients: { cal: 55, p: 7, c: 0, f: 3, missing: [] } },
  fats: { name: "الدهون", categories: ["fats", "nuts"], nutrients: { cal: 45, p: 0, c: 0, f: 5, missing: [] } }
};
const input = {
  targets: { cal: 389.5, p: 20, c: 47, f: 13.5 },
  exchangePlan, foods, activeSlots: [{ id: "breakfast", label: "الإفطار" }],
  groupData, classifyFood: food => food.category, getPortion: food => food.portion,
  isSourceVerified: food => ["exchange-pdf-listed","published-study-listed","yemeni-lab-study-listed","yemeni-bread-study-listed"].includes(food.sourceStatus)
};
const draft = buildDraft(input);
assert.equal(draft.ok, true, "A healthy-adult sample with source-traceable foods should create a draft: " + draft.reason);
assert(draft.energyGap <= 0.10, "Draft energy must remain within 10% of target");
assert(Object.values(draft.deviations).every(value => value <= 0.15), "Draft macros must remain within 15% of target");
const items = draft.meals.breakfast;
assert.equal(items.length, 6, "Each enabled exchange group must contribute one item in this sample");
assert(items.every(item => foods.some(food => food.id === item.sourceFoodId && input.isSourceVerified(food))), "Every generated food must have an approved PDF or regional source");
assert(items.some(item => String(item.sourceFoodId).startsWith("pdf_exchange_milk_lowfat_")), "Milk group should select a low-fat serving from بدائل.pdf");
assert(items.some(item => String(item.sourceFoodId).startsWith("pdf_exchange_vegetables_")), "Vegetable group should select a vegetable serving from بدائل.pdf");

const unverifiedOnly = buildDraft({...input, foods: foods.map(food => ({...food, notes: "تقدير غير موثق", sourceStatus: "estimated"}))});
assert.equal(unverifiedOnly.ok, false, "Unverified food data must block meal drafting");
const missingGroup = buildDraft({...input, groupData: {...groupData, milk_lowfat: {...groupData.milk_lowfat, nutrients: {...groupData.milk_lowfat.nutrients, missing: ["p"]}}}});
assert.equal(missingGroup.ok, false, "A missing exchange nutrient must block meal drafting");
console.log("Source-traceable meal draft integration checks passed; this test is a healthy-adult sample, not clinical validation.");
