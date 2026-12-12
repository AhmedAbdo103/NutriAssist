const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const app = fs.readFileSync("correct-source.html", "utf8");
const issuer = fs.readFileSync("tools/NutriAssist-License-Manager.html", "utf8");
assert(issuer.includes('id="licenseNote"'), "License issuer must expose an optional note field");
assert(issuer.includes("maxlength=\"1000\""), "License note must have a bounded length");
assert((issuer.match(/accountType,accountName,note,/g) || []).length === 3, "Single and both promotional license payloads must sign the note");
assert(app.includes("verifiedLicenseNote = String(payload.note || '').trim().slice(0,1000)"), "Activation must read the note from the verified signed payload");
assert(app.split("verifiedLicenseNote = String(payload.note").length - 1 >= 2, "Signed license note must be restored after app restart as well as initial activation");
assert(app.includes('id="developer-welcome-note"'), "Developer welcome must include a note slot below the welcome sentence");
assert(app.includes('id="license-user-note"'), "Other account types must see the note in onboarding");
assert(app.includes("developerNote.textContent=note"), "Developer note must be inserted as literal text, not HTML");
assert(app.includes("userNote.textContent=note"), "User note must be inserted as literal text, not HTML");
assert(app.includes("period.startedAt ?? period.startsAt ?? payload.validFrom ?? null"), "Activation date must support both native and campaign period start field names");
assert(app.includes("Number.isFinite(startDate.getTime())"), "Invalid activation start dates must never be displayed as Invalid Date");
assert(app.includes("showToast(activationMessage, 'success')"), "Successful activation must use the success notification style");
assert(app.includes("resize:none!important"), "Form textareas must not expose browser resize handles");
assert(app.includes("height:92px;min-height:92px;max-height:92px"), "Activation code field must retain a consistent fixed height");
assert(app.includes("function normalizeLicenseMessage(payload)"), "Signed license payload must support structured admin messages");
assert(app.includes("payload?.message ?? payload?.userMessage ?? payload?.note ?? ''"), "Admin messages must support message fields and legacy note compatibility");
assert(app.includes("function showPendingAdminMessage()"), "User message must be displayed after entering the app");
assert(app.includes("رسالة خاصة من إدارة نَسَق"), "Admin message modal must be clearly identified");
assert(app.includes("nasaq_admin_message_seen_v1_"), "Admin message must be shown once per message identifier");
assert(app.includes("modal.classList.remove('hidden');modal.classList.add('flex')"), "Admin message modal must open when an unseen message exists");
assert(app.includes("if (!hasAdminMessage && !localStorage.getItem('nasaq_tutorial_v2_seen'))"), "Tutorial must not overlap the admin message modal");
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
    "license-user-note": { textContent: "", hidden: true, classList: { toggle(_name, value) { this.value = value; } } }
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
assert.equal(user["license-user-note"].textContent, raw, "Non-developer must see the exact note without a prefix");
assert.equal(user["license-user-note"].classList.value, false, "User note must be visible in onboarding");
assert.equal(user["developer-welcome-note"].classList.value, true, "Non-developer welcome note must remain hidden");
const empty = run(true, "   ");
assert.equal(empty["developer-welcome-note"].classList.value, true, "Empty note must stay hidden");
assert.equal(run(false, "x".repeat(1200))["license-user-note"].textContent.length, 1000, "Displayed note must be capped at 1000 characters");
console.log("License note issuer, signed payload, and welcome rendering checks passed.");
