const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync('correct-source.html', 'utf8');
const checks = [
  ['celebration modal markup', 'id="occasion-celebration"'],
  ['celebration particles container', 'id="celebration-particles"'],
  ['animated celebration card', 'animation:naCelebrationIn'],
  ['floating celebration artwork', 'animation:naCelebrationFloat'],
  ['confetti animation', '@keyframes naCelebrationConfetti'],
  ['success notification style', '.na-toast.is-success .na-toast-panel'],
  ['warning notification style', '.na-toast.is-warning .na-toast-panel'],
  ['error notification style', '.na-toast.is-error .na-toast-panel'],
  ['success SVG check', 'success: \'<path d="m5 12'],
  ['warning SVG icon', 'warning: \'<path d="M12 3.5'],
  ['error SVG X', 'error: \'<path d="m7 7'],
  ['birthday occasion', 'birthday: {'],
  ['Eid al-Fitr occasion', 'eid_fitr:'],
  ['Eid al-Adha occasion', 'eid_adha:'],
  ['Ramadan occasion', 'ramadan:'],
  ['Hijri new year occasion', 'hijri_new_year:'],
  ['occasion entry trigger', 'showOccasionCelebration(currentOccasion)'],
  ['birthday cake and candles', 'كيكة عيد ميلاد وبالونات'],
  ['Eid lanterns and crescent', 'هلال وفوانيس وزخارف العيد'],
  ['Ramadan lantern', 'فانوس رمضان وهلال ونجوم'],
  ['Eid al-Adha sheep', 'خروف العيد وزخارف وهلال'],
  ['Hijri year camel caravan', 'قافلة جمال في صحراء تحت الهلال'],
  ['lantern swing animation', '@keyframes naLanternSwing'],
  ['camel movement animation', '@keyframes naCamelWalk'],
  ['sheep movement animation', '@keyframes naSheepBounce'],
  ['balloon float animation', '@keyframes naBalloonFloat']
];
for (const [label, needle] of checks) assert(html.includes(needle), 'Missing: ' + label);

// Compile the inline application script shipped to Android.
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\btype\s*=\s*["']application\/json["']/i.test(match[1]))
  .map(match => match[2]).filter(source => source.trim());
assert(scripts.length > 0, 'No inline application script found');
scripts.forEach((source, index) => {
  try { new Function(source); }
  catch (error) { throw new Error('Inline script ' + index + ' has syntax error: ' + error.message); }
});

// Execute the real toast function against a small DOM test double.
const start = html.indexOf('function showToast(');
const end = html.indexOf('function closeOccasionCelebration(', start);
assert(start >= 0 && end > start, 'Toast function boundaries not found');
const toastFunction = html.slice(start, end);
const classSet = new Set();
const toast = { classList: {
  add: (...names) => names.forEach(name => classSet.add(name)),
  remove: (...names) => names.forEach(name => classSet.delete(name))
}};
const icon = { innerHTML: '' };
const message = { textContent: '' };
const elements = { toast, 'toast-icon-svg': icon, 'toast-msg': message };
const context = {
  document: { getElementById: id => elements[id] },
  window: {},
  clearTimeout: () => {},
  setTimeout: () => 1
};
vm.runInNewContext(toastFunction + '\nshowToast("تم الحفظ", "success");', context);
assert(classSet.has('is-success'), 'Success toast state was not applied');
assert(icon.innerHTML.includes('m5 12'), 'Success toast SVG check was not rendered');
classSet.clear();
vm.runInNewContext(toastFunction + '\nshowToast("راجع البيانات", "warning");', context);
assert(classSet.has('is-warning'), 'Warning toast state was not applied');
assert(icon.innerHTML.includes('M12 3.5'), 'Warning toast SVG icon was not rendered');
classSet.clear();
vm.runInNewContext(toastFunction + '\nshowToast("تعذر الحفظ", "error");', context);
assert(classSet.has('is-error'), 'Error toast state was not applied');
assert(message.textContent === 'تعذر الحفظ', 'Toast message was not updated');
assert(icon.innerHTML.includes('m7 7'), 'Error toast SVG X was not rendered');

console.log('UI feedback tests passed: ' + checks.length + ' source checks, inline JS syntax, and success/warning/error toast behavior.');


// Verify the profile phone field and in-app contact actions shipped to Android.
for (const [label, needle] of [
  ['profile phone country selector', 'id="set-phone-country"'],
  ['profile phone input', 'id="set-phone-number"'],
  ['profile phone persistence', 'phoneCountryCode,'],
  ['profile phone included in unified report header', 'const profilePhoneRaw=String(userProfile?.phone||((userProfile?.phoneCountryCode||\'\')+(userProfile?.phoneNumber||\'\'))).trim();'],
  ['report phone safely escaped and rendered', 'هاتف التواصل:</b> \'+escapeReportHtml(profilePhoneRaw)'],
  ['contact us section', 'id="nasaq-contact-us"'],
  ['WhatsApp contact action', 'https://wa.me/967777076608'],
  ['direct call contact action', 'href="tel:+967777076608"']
]) assert(html.includes(needle), 'Missing: ' + label);

// Run the actual country-aware normalization and validation functions.
const phoneStart = html.indexOf('const NASAQ_PHONE_RULES=');
const phoneEnd = html.indexOf("document.addEventListener('DOMContentLoaded',initNasaqPhonePicker);", phoneStart);
assert(phoneStart >= 0 && phoneEnd > phoneStart, 'Profile phone validation functions not found');
const phoneCode = html.slice(phoneStart, phoneEnd);
const phoneContext = {};
vm.runInNewContext(phoneCode + '\nthis.normalizePhone=normalizeNasaqProfilePhoneInput; this.validatePhone=validateNasaqProfilePhone;', phoneContext);
const normalizePhone = phoneContext.normalizePhone;
const validatePhone = phoneContext.validatePhone;
const yemenNumber = normalizePhone('٧٧٧٠٧٦٦٠٨', '+967');
assert(yemenNumber === '777076608', 'Arabic-Indic digits were not normalized for Yemen');
assert(validatePhone('+967', yemenNumber), 'Valid 9-digit Yemeni mobile number was rejected');
assert(!validatePhone('+967', '77707660'), 'Short Yemeni phone number was accepted');
assert(!validatePhone('+967', '877076608'), 'Yemeni number not starting with 7 was accepted');
assert(normalizePhone('+967777076608', '+967') === '777076608', 'International format was not normalized');
assert(validatePhone('+966', '501234567'), 'Valid Saudi mobile number was rejected');
assert(!validatePhone('+966', '401234567'), 'Invalid Saudi mobile prefix was accepted');

console.log('Profile phone/contact tests passed: country selector, persistence, WhatsApp/call actions, Arabic digits, international format, and country-specific validation.');

// Screen motion and Android WebView scroll-owner regression checks.
for (const [label, needle] of [
  ['screen transition animation restored', '#main-app-shell .app-screen.nasaq-screen-transition-in{animation:naScreenEnterV2'],
  ['screen transition keyframes', '@keyframes naScreenEnterV2'],
  ['modal entrance motion', '.modal-animate{animation:naPanelEnterV2'],
  ['button press feedback', 'button:not(:disabled):active'],
  ['reduced-motion accessibility', '@media(prefers-reduced-motion:reduce)'],
  ['stable vertical app scroll container', '#main-app-shell>main{min-height:0!important;overflow-y:auto!important'],
  ['navigation resets the actual app scroller', 'const appScroller = document.querySelector(\'#main-app-shell > main\');'],
  ['navigation scrolls app content to top', 'if (appScroller) { appScroller.scrollTop = 0; appScroller.scrollLeft = 0; }']
]) assert(html.includes(needle), 'Missing: ' + label);
console.log('Motion/scroll tests passed: navigation, screen and modal transitions, button feedback, reduced-motion support, and Android scroll owner.');
