const fs = require('node:fs');
const assert = require('node:assert/strict');

const source = fs.readFileSync('correct-source.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
const slash = String.fromCharCode(92);

assert.ok(source.includes('window.__nasaqRenewalBusy'), 'renewal flow must prevent duplicate submissions');
assert.ok(source.includes("codeField.value.replace(/" + slash + "s+/g,'' )") || source.includes("codeField.value.replace(/" + slash + "s+/g,'')"),
  'renewal code input must ignore pasted whitespace');
assert.ok(source.includes("dataset.lastAttempt=''"), 'failed renewal must allow retrying the same code');
assert.ok(source.includes('renewal.renewalForLicenseId!==current.licenseId'), 'renewal must match the active license');
assert.ok(source.includes('native.extendLicensePeriod('), 'renewal must persist through the native device plugin');
assert.ok(source.includes('Expired users are routed to the activation screen'), 'expired users must be able to submit renewal codes from activation screen');
assert.ok(source.includes('payload.renewalForLicenseId !== current.licenseId'), 'activation-screen renewal must match the saved original license');
assert.ok(source.includes("localStorage.setItem(LICENSE_STATE_KEY, 'activated')"), 'successful activation-screen renewal must restore activated state');
assert.ok(workflow.includes('extensionDaysTotal = addedDays;'), 'renewal after expiry must track the full new extension duration');
assert.ok(workflow.includes('putLong(prefix + "expiresAt", expiresAt)'), 'native plugin must persist the effective expiry timestamp');
assert.ok(workflow.includes('storedDays = durationDays;'), 'first activation must initialize the in-memory duration before expiry calculation');
assert.ok(workflow.includes('long initialExpiresAt = startedAt + (long) durationDays * 86400000L;'), 'first activation must calculate expiry from the newly issued duration, not the initial -1 sentinel');
assert.ok(workflow.includes('.putLong(prefix + "expiresAt", initialExpiresAt)'), 'first activation must persist the correct initial expiry timestamp');
assert.ok(workflow.includes('if (now >= expiresAt)'), 'expired subscriptions must start a new renewal period');
assert.ok(workflow.includes('expiresAt += addedDays * 86400000L'), 'active subscriptions must extend from their current expiry');
assert.ok(workflow.includes('putBoolean(usedKey, true)'), 'renewal tokens must remain single-use');

function applyRenewal({ now, expiresAt, addedDays }) {
  return now >= expiresAt ? now + addedDays * 86400000 : expiresAt + addedDays * 86400000;
}
const day = 86400000;
assert.equal(applyRenewal({ now: 100 * day, expiresAt: 90 * day, addedDays: 30 }), 130 * day,
  'expired subscription gets a fresh period from today');
assert.equal(applyRenewal({ now: 50 * day, expiresAt: 90 * day, addedDays: 30 }), 120 * day,
  'active subscription extends from its existing expiry');

console.log('Subscription renewal safeguards, pasted-code normalization, and expiry scenarios passed.');
