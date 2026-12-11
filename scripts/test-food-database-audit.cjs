const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("correct-source.html", "utf8");
const start = source.indexOf("const DEFAULT_FOODS = [");
const end = source.indexOf("\n        ];", start);
assert(start >= 0 && end > start, "Default food database boundaries missing");
const foods = new Function(source.slice(start, end + 11) + "; return DEFAULT_FOODS;")();
const statusStart = source.indexOf("        DEFAULT_FOODS.forEach(food => {", end);
const statusEnd = source.indexOf("        const MEAL_SLOTS", statusStart);
assert(statusStart >= 0 && statusEnd > statusStart, "Food provenance classification block missing");
vm.runInNewContext(source.slice(statusStart, statusEnd), { DEFAULT_FOODS: foods });
assert.equal(foods.length, 270, "Unexpected default food record count");
assert(foods.every(food => food && food.id && food.title && food.category), "Every default food must have an explicit category and identity");
assert.equal(new Set(foods.map(food => food.id)).size, foods.length, "Food IDs must be unique");
for (const food of foods) {
  for (const key of ["cal", "p", "c", "f"]) assert(Number.isFinite(Number(food[key])) && Number(food[key]) >= 0, food.id + " has invalid " + key);
  assert(["reference-listed","published-study-listed","claimed-lab-analysis","estimated","unverified"].includes(food.sourceStatus), food.id + " must have a provenance status");
}
const counts = {};
for (const food of foods) counts[food.sourceStatus] = (counts[food.sourceStatus] || 0) + 1;
assert.equal(counts["reference-listed"], 105, "USDA source labels must remain separately counted");
assert.equal(counts["published-study-listed"], 61, "Published Jordanian study labels must remain separately counted");
assert.equal(counts["claimed-lab-analysis"], 5, "Local lab-analysis claims must remain separately counted");
assert.equal(counts.estimated, 54, "Estimated foods must remain explicitly identified");
assert.equal(counts.unverified, 45, "Unverified foods must remain explicitly identified");

const generatorStart = source.indexOf("function buildNasaqDraftMealPlan(");
const generatorEnd = source.indexOf("\n        function applySmartMealPreset()", generatorStart);
assert(generatorStart >= 0 && generatorEnd > generatorStart, "Meal draft generator boundaries missing");
const generator = source.slice(generatorStart, generatorEnd);
assert(generator.includes("typeof isSourceVerified!=='function' || !isSourceVerified(food)"), "Meal generator must fail closed without a food source verifier");
assert(source.includes("isSourceVerified:food=>/USDA FoodData Central/i.test(String(food.notes||'')) && /\\bFDC\\s*\\d+/i.test(String(food.notes||''))"), "Meal generator must require an explicit USDA FDC identifier");

const manifest = JSON.parse(fs.readFileSync("docs/food-database-review-queue.json", "utf8"));
assert.equal(manifest.recordCount, foods.length, "Review queue must cover every food");
assert.equal(manifest.statusCounts["usda-fdc-id-listed"], 10, "Review queue must count explicit FDC identifiers");
assert.equal(manifest.statusCounts["usda-source-label-no-fdc-id"], 95, "Review queue must distinguish USDA labels without FDC identifiers");
console.log("Food database integrity and provenance gates passed; scientific item-by-item verification remains open.");
