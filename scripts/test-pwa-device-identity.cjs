const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('correct-source.html', 'utf8');
const issuer = fs.readFileSync('tools/NutriAssist-License-Manager.html', 'utf8');
const pwaWorkflow = fs.readFileSync('.github/workflows/deploy-iphone-pwa.yml', 'utf8');

assert(app.includes("const WEB_IDENTITY_DB = 'NasaqPwaIdentityV1'"), 'PWA identity must have a dedicated IndexedDB database');
assert(app.includes("indexedDB.open(WEB_IDENTITY_DB, 1)"), 'PWA identity must persist in IndexedDB');
assert(app.includes("crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])"), 'PWA private key must be generated as non-exportable P-256');
assert(app.includes("crypto.subtle.exportKey('spki',pair.publicKey)"), 'PWA activation must expose the public key for signed license issuance');
assert(app.includes("const deviceId='DEV-'+Array.from(digest.slice(0,3))"), 'PWA device ID must use the same DEV-XXXXXX derivation format');
assert(app.includes("window.Capacitor?.Plugins?.DeviceIdentity || WEB_DEVICE_IDENTITY_ADAPTER"), 'Android must retain its native plugin while Safari uses the WebCrypto adapter');
assert(app.includes("signatureFormat:'raw'"), 'WebCrypto ECDSA signatures must be identified as raw format');
assert(app.includes("proof.signatureFormat === 'raw' ? bytesFromB64(proof.signature) : derEcdsaToRaw"), 'License verification must support both WebCrypto raw and Android DER signatures');
assert(app.includes("async getLicensePeriod({licenseId,durationDays})"), 'PWA must persist subscription periods locally');
assert(app.includes("async extendLicensePeriod({licenseId,renewalId,baseDurationDays,extensionDays})"), 'PWA must support local renewal code application');
assert(app.includes("webDbPut('renewals',renewal"), 'PWA renewal IDs must be recorded as single-use');
assert(issuer.includes("/^DEV-[A-F0-9]{6}$/"), 'Existing license manager must accept the PWA device ID format');
assert(issuer.includes("devicePublicKey=cleanKey($('deviceKey').value)"), 'Existing license manager must bind signed licenses to the PWA public key');
assert(pwaWorkflow.includes('node scripts/test-pwa-device-identity.cjs'), 'PWA deployment must run the device identity regression test');
assert(pwaWorkflow.includes('deploy-cloudflare:'), 'A Cloudflare Pages deployment job must be available as the VPN-free host');
assert(pwaWorkflow.includes('CLOUDFLARE_API_TOKEN') && pwaWorkflow.includes('CLOUDFLARE_ACCOUNT_ID'), 'Cloudflare deployment must use repository secrets rather than hard-coded credentials');
assert(pwaWorkflow.includes('--project-name=nasaq-iphone-pwa'), 'Cloudflare deployment must target the Nasaq iPhone PWA project');
assert(pwaWorkflow.includes('--branch=fix/nasaq-notifications-assessment-ux-2026-12-26'), 'Cloudflare production must deploy the tested Nasaq source branch');

console.log('PWA device identity, signed-license compatibility, and renewal checks passed.');
