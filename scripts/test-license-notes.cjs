const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const app = fs.readFileSync("correct-source.html", "utf8");
const issuer = fs.readFileSync("tools/NutriAssist-License-Manager.html", "utf8");
assert(issuer.includes('id="licenseMessageTitle"'), "License issuer must expose a custom message title field");
assert(issuer.includes('id="licenseNote"'), "License issuer must expose an optional message body field");
assert(issuer.includes("maxlength=\"1000\""), "License note must have a bounded length");
assert((issuer.match(/accountType,accountName,note,message,/g) || []).length === 3, "Single and both promotional license payloads must sign the custom message");
assert(app.includes("verifiedLicenseNote = String(payload.note || '').trim().slice(0,1000)"), "Activation must read the note from the verified signed payload");
assert(app.split("verifiedLicenseNote = String(payload.note").length - 1 >= 2, "Signed license note must be restored after app restart as well as initial activation");
assert(app.includes('id="developer-welcome-note"'), "Developer welcome must include a note slot below the welcome sentence");
assert(app.includes('id="na-admin-message-modal"'), "Other account types must receive the custom message modal after onboarding");
assert(app.includes("developerNote.textContent=note"), "Developer note must be inserted as literal text, not HTML");
assert(app.includes("userNote.textContent='';userNote.classList.add('hidden')"), "User message must not appear in onboarding before the profile is completed");
assert(app.includes("validDate(period.startedAt) || validDate(period.startsAt) || validDate(payload.validFrom)"), "Activation date must skip invalid date candidates");
assert(app.includes("Number.isFinite(startDate.getTime())"), "Invalid activation start dates must never be displayed as Invalid Date");
assert(app.includes("showToast(activationMessage, 'success')"), "Successful activation must use the success notification style");
assert(app.includes("resize:none!important"), "Form textareas must not expose browser resize handles");
assert(app.includes("height:92px;min-height:92px;max-height:92px"), "Activation code field must retain a consistent fixed height");
assert(app.includes("function normalizeLicenseMessage(payload)"), "Signed license payload must support structured admin messages");
assert(app.includes("payload?.message ?? payload?.userMessage ?? payload?.note ?? ''"), "Admin messages must support message fields and legacy note compatibility");
assert(app.includes("function showPendingAdminMessage()"), "User message must be displayed after entering the app");
assert(app.includes("رسالة خاصة من إدارة نَسَق"), "Admin message modal must be clearly identified");
assert(app.includes("nasaq_admin_message_seen_v2_"), "Admin message must be shown once per message identifier and content revision");
assert(app.includes("const signature=[message.title||'',message.body||'',message.sender||''].join('|')"), "Admin message deduplication must account for the signed message content");
assert(app.includes("window.__nasaqPendingAdminMessageSeenKey=seenKey"), "Admin message must only be marked as seen after the user closes it");
assert(app.includes("modal.classList.remove('hidden');modal.classList.add('flex')"), "Admin message modal must open when an unseen message exists");
assert(app.includes("if (!hasAdminMessage && !localStorage.getItem('nasaq_tutorial_v3_seen'))"), "Updated assistant introduction must appear once without overlapping the admin message modal");
assert(app.includes("localStorage.setItem('nasaq_tutorial_v3_seen','1')"), "Updated tutorial completion must be persisted independently from the legacy tutorial version");
assert(app.includes("validDate(period.startedAt) || validDate(period.startsAt) || validDate(payload.validFrom)"), "Activation date selection must skip invalid date candidates");
assert(app.includes("height:92px!important;min-height:92px!important;max-height:92px!important;box-sizing:border-box!important;resize:none!important"), "Activation code textarea must have fixed dimensions and no resize handle");
assert(app.includes('id="set-clinic-name"'), "Profile settings must allow an optional organization name");
assert(app.includes("clinicName?'<div class=\"na-report-brand-wrap\"><div class=\"na-report-clinic-title\">'+clinicName"), "Report header must show only the organization name supplied by the user");
assert(!app.includes('na-report-clinic">الاستشارات التغذوية والعلاجية</div>'), "Report must not force a generic clinic tagline when no organization is configured");
assert(app.includes('id="weight-source" onchange="toggleWeightSource()"'), "Weight entry must offer a measured or estimated mode selector");
assert(app.includes('id="weight-direct-field"'), "Direct weight field must be grouped for conditional display");
assert(app.includes('id="weight-estimation-panel" class="col-span-2 hidden'), "Estimated-weight inputs must stay hidden until the estimated mode is selected");
assert(app.includes("function toggleWeightSource()"), "Weight source selector must toggle the corresponding input group");
assert(app.includes("if(document.getElementById('weight-source')?.value!=='estimated')"), "Estimated weight calculation must require selecting the estimated mode first");
assert(app.includes("تنبيه|تحذير|يرجى|انتبه|احذر") && app.includes(": 'info'"), "Neutral notifications must use the informational state when no status keyword is detected");
assert(app.includes(".na-toast.is-info .na-toast-panel{background:rgb(var(--brand-600))"), "Informational notifications must use the selected app accent color");
assert(app.includes("info: '<circle cx=\"12\" cy=\"12\""), "Informational notifications must use a formal information icon");

const start = app.indexOf("        function renderVerifiedLicenseNote()");
const end = app.indexOf("\n        function showDeveloperWelcome", start);
assert(start >= 0 && end > start, "Could not locate license-note renderer");
const renderer = app.slice(start, end);
function run(isDeveloper, note) {
  const nodes = {
    "developer-welcome-note": { textContent: "", hidden: true, classList: { toggle(_name, value) { this.value = value; } } },
    "license-user-note": { textContent: "", hidden: true, classList: { toggle(_name, value) { this.value = value; }, add() { this.value = true; } } }
  };
  const sandbox = {
    verifiedLicenseNote: note,
    document: { getElementById: id => nodes[id] || null },
    isVerifiedDeveloperAccount: () => isDeveloper
  };
  vm.createContext(sandbox);
  vm.runInContext(renderer + "\nrenderVerifiedLicenseNote();", sandbox);
  return nodes;
}
const raw = "يرجى التواصل معي عند انتهاء التجربة\nأحمد";
const developer = run(true, raw);
assert.equal(developer["developer-welcome-note"].textContent, raw, "Developer must see the exact note without a prefix");
assert.equal(developer["developer-welcome-note"].classList.value, false, "Developer note must be visible");
assert.equal(developer["license-user-note"].classList.value, true, "Developer note must not be duplicated in onboarding");
const user = run(false, raw);
assert.equal(user["license-user-note"].textContent, "", "Non-developer message must not be displayed before completing onboarding");
assert.equal(user["license-user-note"].classList.value, true, "User note slot must remain hidden during onboarding");
assert.equal(user["developer-welcome-note"].classList.value, true, "Non-developer welcome note must remain hidden");
const empty = run(true, "   ");
assert.equal(empty["developer-welcome-note"].classList.value, true, "Empty note must stay hidden");
assert.equal(run(false, "x".repeat(1200))["license-user-note"].textContent.length, 0, "User message is shown in the post-login modal, not the onboarding note slot");
assert(issuer.includes("messageTitle,body:note,sender:'إدارة نَسَق'"), "Issuer must create a structured title/body message for the target license");
assert(issuer.includes("أدخل عنوان الرسالة ومحتواها معاً، أو اتركهما فارغين"), "Issuer must require both title and body when a message is enabled");

assert(app.includes('id="nasaq-offline-assistant-launch" class="hidden"'), "Assistant launcher must be hidden before profile completion");
assert(app.includes("localStorage.getItem('nutriassist_session_active_v1')==='1'"), "Assistant must require an active signed-in session");
assert(app.includes("['male','female'].includes(p.gender)&&p.dob"), "Assistant must require a complete user profile including gender and date of birth");
assert(app.includes("!shell.classList.contains('hidden')"), "Assistant must remain hidden outside the main app shell");
assert(app.includes("onboarding.classList.contains('hidden')"), "Assistant must not appear on the onboarding screen");
assert(app.includes("activation.classList.contains('hidden')"), "Assistant must not appear on the activation screen");
assert(app.includes("const assistantFemale=profile.gender==='male'"), "Male account holders must receive a female assistant and female account holders a male assistant");
assert(app.includes("title:assistantFemale?'مساعدة نَسَق':'مساعد نَسَق'"), "Assistant name must switch with the account holder's gender");
assert(app.includes("window.NasaqOfflineAssistant?.refreshPersona?.()"), "Changing account gender must refresh the assistant persona");
assert(app.includes("if(!refreshPersona()){return;}"), "Opening the assistant must re-check profile eligibility and persona");
assert(app.includes("assistantFemale?/female|woman|zira|samantha|hoda|laila|layla|mariam|amira|google.*arabic/i.test(v.name):/male|man|david|mark|ahmed|hassan|google.*arabic.*male/i.test(v.name)"), "Speech voice selection must attempt to match the assistant persona");
assert(app.includes("if(step.assistantIntro){const assistantFemale=userProfile?.gender==='male'"), "Introductory tour must use the account-specific assistant persona");
assert(app.includes("if(step.assistantHelp){const userFemale=userProfile?.gender==='female'") && app.includes("بعد إنهاء الجولة ستجدين زر «مساعدة نَسَق»") && app.includes("بعد إنهاء الجولة ستجد زر «مساعدة نَسَق»"), "Assistant help tutorial must address female and male users with matching Arabic grammar");
assert(app.includes('class="na-assistant-full-robot"') && app.includes('<svg viewBox="0 0 120 160"') && app.includes('<linearGradient id="naBotCoat"'), "Assistant must use a distinctive full-body nutrition doctor robot rather than a generic flower");
assert(app.includes("const femaleRobotMarkup=") && app.includes("aria-label=\"روبوت دكتورة تغذية\""), "Male users must receive a visibly female doctor robot");
assert(app.includes('fill="#ff75b7"') && app.includes('a92f72'), "Female doctor robot must have a distinctive pink hair bow");
assert(app.includes('width:39px!important;height:52px!important;min-width:39px!important;min-height:52px!important'), "Floating doctor robot must use the approved compact 39x52 footprint");
assert(app.includes('Q37 13 50 11Q69 7 81 20'), "Male doctor robot must have a distinct masculine short hairstyle");
assert(app.includes("if(launcherRobot)launcherRobot.innerHTML=persona.assistantFemale?femaleRobotMarkup:maleRobotMarkup"), "Assistant launcher must render the robot matching the user's opposite-gender persona");
assert(app.includes("if(headRobot){headRobot.innerHTML=persona.assistantFemale?femaleHeadSvg:maleHeadSvg"), "Assistant panel avatar must also match the selected persona");
assert(app.includes("if (decorLayer && activeOcc === 'evening')"), "Hijri lunar phase must appear only at night and not overlap daytime or occasion artwork");
assert(!app.includes("border-radius:50%!important}\n#nasaq-offline-assistant-launch .na-assistant-robot-icon"), "Legacy circular assistant launcher styling must be removed");
assert(app.includes("#nasaq-offline-assistant-launch{width:39px!important;height:52px!important;min-width:39px!important;min-height:52px!important;") && app.includes("border-radius:0!important;background:transparent!important"), "Compact assistant launcher must remain full-body at 39x52 and outside any circle");
for (const topic of ['gi-reflux','gi-diarrhea','gi-constipation','gi-ibs','celiac','lactose','renal-potassium','renal-phosphorus','liver','icu','refeeding','malnutrition','oncology','wounds','burns','anemia-iron','vitamin-d','hypertension','lipids','gout','food-allergy','dysphagia','enteral','parenteral','elderly','sports','micronutrients','hydration','pregnancy-gain','clinical-documentation']) {
  assert(app.includes("id:'"+topic+"'"), "Offline assistant knowledge topic is missing: "+topic);
}
assert(app.includes("version:4"), "Assistant knowledge and persona engine version must be incremented");


assert(app.includes('id="nasaq-exchange-quota-page"') && app.includes('id="nasaq-exchange-distribution-page"'), "Exchange servings must be split into a total-quota page and a separate meal-distribution page");
assert(app.includes("function updateNasaqExchangeQuota(id,value)"), "Exchange planner must accept a manual total serving quota per food group");
assert(app.includes("function stepNasaqExchangePortion(id,meal,delta)"), "Meal distribution must provide explicit plus/minus serving controls");
assert(app.includes("تجاوزت إجمالي حصص هذه المجموعة"), "Meal distribution must prevent allocating more servings than the approved group total");
assert(app.includes("exchangeQuota: nasaqExchangeQuota"), "Approved group serving totals must be stored with the patient visit");
assert(app.includes("window.toggleAdditionalAnthropometry=function(forceOpen)"), "Additional anthropometry toggle must explicitly control visibility");
assert(app.includes("fields.style.setProperty('display',opening?'block':'none','important')"), "Additional anthropometry visibility must not depend only on conflicting hidden classes");
assert(!app.includes('onclick="toggleAdditionalAnthropometry()"'), "Additional anthropometry must use one click handler only to avoid double toggling");
assert(app.includes('@keyframes naStarSparkle'), "Night stars must have premium sparkle animation");
assert(app.includes('nasaq-premium-night-sky-v1'), "Premium moon and stars styling must be present");
assert(app.includes('id="clinical-reference-disclosure"'), "Clinical calculations must show their reference attribution");
assert(app.includes('رقم الصفحة غير موثق في قاعدة التطبيق الحالية'), "The app must not invent page numbers when a source edition page is unavailable");
assert(app.includes("Section K: Modifications in Sodium") && app.includes("رقم الصفحة غير موثق في قاعدة التطبيق الحالية") && !app.includes("ص 243: Sodium Restricted Diets، وص 246: DASH"), "Hypertension attribution must not invent unverified edition page numbers");


assert(app.includes('CHO / الإجمالي') && app.includes('PRO / الإجمالي') && app.includes('الإجمالي: ') && app.includes('function calculateNasaqExchangeQuotaTotal') && app.includes('cell(\'cal\',n.cal)'), "Approved exchange servings must show per-serving values and multiplied totals in the visible nutrient columns");
const quotaHelperStart = app.indexOf("function calculateNasaqExchangeQuotaTotal(");
const quotaHelperBoundary = app.slice(quotaHelperStart).match(/\n\s*function initializeNasaqExchangePlan/);
const quotaHelperEnd = quotaHelperBoundary ? quotaHelperStart + quotaHelperBoundary.index : -1;
assert(quotaHelperStart >= 0 && quotaHelperEnd > quotaHelperStart, "Could not locate exchange quota multiplication helper");
const quotaSandbox = {};
vm.createContext(quotaSandbox);
vm.runInContext(app.slice(quotaHelperStart, quotaHelperEnd) + "\nthis.calculateNasaqExchangeQuotaTotal = calculateNasaqExchangeQuotaTotal;", quotaSandbox);
const threeServings = quotaSandbox.calculateNasaqExchangeQuotaTotal({ c:12, p:8, f:5, cal:120, missing:[] }, 3);
assert.equal(JSON.stringify(threeServings), JSON.stringify({ c:36, p:24, f:15, cal:360 }), "Three approved servings must multiply all known per-serving nutrients exactly once");
const oneServing = quotaSandbox.calculateNasaqExchangeQuotaTotal({ c:12, p:8, f:5, cal:120, missing:[] }, 1);
assert.equal(JSON.stringify(oneServing), JSON.stringify({ c:12, p:8, f:5, cal:120 }), "One approved serving must preserve the per-serving values");
const missingServing = quotaSandbox.calculateNasaqExchangeQuotaTotal({ c:12, p:8, f:5, cal:120, missing:["p","cal"] }, 3);
assert.equal(JSON.stringify(missingServing), JSON.stringify({ c:36, p:null, f:15, cal:null }), "Missing nutrient values must remain unspecified, not be converted to zero");
const zeroQuota = quotaSandbox.calculateNasaqExchangeQuotaTotal({ c:12, p:8, f:5, cal:120, missing:[] }, 0);
assert.equal(JSON.stringify(zeroQuota), JSON.stringify({ c:0, p:0, f:0, cal:0 }), "An explicitly approved zero quota must produce zero totals");
assert.equal(quotaSandbox.calculateNasaqExchangeQuotaTotal({ c:12, p:8, f:5, cal:120, missing:[] }, null), null, "An unspecified quota must not be treated as zero");
const maternalAdjustmentIndex = app.indexOf("maternalNote = `تمت إضافة +");
const completeBaselineIndex = app.indexOf("consult.baseTee = tee;", maternalAdjustmentIndex);
assert(maternalAdjustmentIndex >= 0 && completeBaselineIndex > maternalAdjustmentIndex, "Restricted profile reset must preserve maternal energy additions in the baseline");
assert(app.includes("const enteredAge=Number(consult.age);") && app.includes("const populationRestricted=consult.popGroup==='pediatric'||consult.popGroup==='maternal'||(ageYears!==null&&ageYears<18)") && app.includes("const hasDiagnosis=diseases.length>0||customDiseases.length>0") && app.includes("consult.calorieAdjustment=value") && app.includes("consult.calories=Math.max(1,Math.round(consult.baseTee+value))") && app.includes("تنبيه سريري: توجد حالة مرضية") && !app.includes("nasaq-energy-adjustment-clinical-reason"), "Adult disease cases must allow the selected energy adjustment with a clinical warning only; pediatric and maternal restrictions remain");
assert(app.includes("consult.calories=Math.max(1,Math.round(consult.baseTee+value))") && app.includes("recomputeMacrosUI();"), "Optional energy adjustment must recalculate final calories and macro targets");
assert(app.includes('المعتمد: \'') && app.includes('المتبقي: \'') && app.includes('min-w-[150px]') && app.includes('whitespace-nowrap'), "Meal distribution rows must show approved and remaining servings beside unwrapped group names");
assert(app.includes('id="food-picker-search"') && app.includes('function normalizeFoodPickerText') && app.includes('function renderFoodPickerList') && app.includes('const suggested=rows.filter(x=>x.score>0)') && app.includes('const others=rows.filter(x=>x.score<=0)'), "Meal food picker must support live normalized search and always show both suggested and remaining foods");
assert(app.includes('مقترح لوجبة ') && app.includes('بقية الأطعمة') && app.includes('clearFoodPickerSearch()'), "Food picker must separate meal suggestions from other foods and offer a clear-search control");
assert(app.includes('id="nasaq-energy-adjustment-amount"') && app.includes('<option value="1">زيادة (+)</option>') && app.includes('<option value="-1">إنقاص (−)</option>'), "Assessment must accept a specialist-entered calorie amount with increase/decrease direction");
assert(app.includes('function scheduleNasaqMidnightRefresh') && app.includes('window.__nasaqLastRenderedLocalDay') && app.includes("document.addEventListener('visibilitychange'"), "Home greeting dates must refresh at local midnight and when the app resumes after midnight");
assert(app.includes('width:39px!important;height:52px!important;min-width:39px!important;min-height:52px!important'), "Floating Nasaq assistant must remain compact");

console.log("License issuer custom message, signed payload, and post-onboarding rendering checks passed.");
