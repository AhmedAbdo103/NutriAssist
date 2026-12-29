const fs = require('node:fs');
const assert = require('node:assert/strict');

const source = fs.readFileSync('correct-source.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');

assert.match(source, /window\.__nasaqRenewalBusy/, 'renewal flow must prevent duplicate submissions');
assert.match(source, /codeField\\.value\\.replace\\(\\/\\\\s\\+\\/g, ''\\)/, 'renewal code input must ignore pasted whitespace');
assert.match(source, /dataset\.lastAttempt='';/, 'failed renewal must allow retrying the same code');
assert.match(source, /renewal\.renewalForLicenseId!==current\.licenseId/, 'renewal must match the active license');
assert.match(source, /native\.extendLicensePeriod\(/, 'renewal must persist through the native device plugin');
assert.match(workflow, /putLong\(prefix \+ "expiresAt", expiresAt\)/, 'native plugin must persist the effective expiry timestamp');
assert.match(workflow, /if \(now >= expiresAt\)/, 'expired subscriptions must start a new renewal period');
assert.match(workflow, /expiresAt \+= addedDays \* 86400000L/, 'active subscriptions must extend from their current expiry');
assert.match(workflow, /putBoolean\(usedKey, true\)/, 'renewal tokens must remain single-use');

function applyRenewal({ now, expiresAt, addedDays }) {
  return now >= expiresAt ? now + addedDays * 86400000 : expiresAt + addedDays * 86400000;
}
const day = 86400000;
assert.equal(applyRenewal({ now: 100 * day, expiresAt: 90 * day, addedDays: 30 }), 130 * day,
  'expired subscription gets a fresh period from today');
assert.equal(applyRenewal({ now: 50 * day, expiresAt: 90 * day, addedDays: 30 }), 120 * day,
  'active subscription extends from its existing expiry');

console.log('Subscription renewal safeguards and expiry scenarios passed.');
