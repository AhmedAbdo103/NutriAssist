const fs = require('node:fs');
const assert = require('node:assert/strict');

const source = fs.readFileSync('correct-source.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');

// Prevent accidental function shadowing: later declarations silently replace earlier handlers.
const declarations = new Map();
for (const match of source.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
  declarations.set(match[1], (declarations.get(match[1]) || 0) + 1);
}
const duplicates = [...declarations].filter(([, count]) => count > 1);
assert.deepEqual(duplicates, [], 'Duplicate top-level function declarations must not silently override handlers');

// Android backup transport is encrypted with an AES-256 key held by Android Keystore.
assert(workflow.includes('KeyStore.getInstance("AndroidKeyStore")'), 'Automatic backup key must be stored in Android Keystore');
assert(workflow.includes('KeyProperties.KEY_ALGORITHM_AES'), 'Automatic backup must use an Android Keystore AES key');
assert(workflow.includes('setKeySize(256)'), 'Automatic backup key must be 256-bit');
assert(workflow.includes('Cipher.getInstance("AES/GCM/NoPadding")'), 'Automatic backup must use authenticated AES-GCM encryption');
assert(workflow.includes('new GCMParameterSpec(128, iv)'), 'Automatic backup must authenticate its GCM tag');
assert(workflow.includes('encryptAutoBackup(data)'), 'Automatic backup writes must encrypt before storage');
assert(workflow.includes('decryptAutoBackup(stored)'), 'Automatic backup reads must decrypt before returning data');
assert(workflow.includes('One-time compatibility path for automatic backups created by older app versions'), 'Existing plaintext automatic backups must remain readable for migration');
assert(workflow.includes('AUTO_BACKUP = "nutriassist-auto-backup-v1.json"'), 'Existing automatic-backup filename must be preserved for upgrade compatibility');

// Reduce common Android disclosure paths and prevent system cloud/device backup.
assert(workflow.includes('FLAG_SECURE'), 'Android app window must hide patient records from screenshots and recent-app previews');
assert(workflow.includes('app.set(android + "allowBackup", "false")'), 'Android cloud/device backup must remain disabled');
assert(workflow.includes('app.set(android + "fullBackupContent", "false")'), 'Android full backup rules must remain disabled');

// Ensure the notification test is actually part of CI, not merely present in the repository.
assert(workflow.includes('node scripts/test-notifications.cjs'), 'Notification recovery and permission tests must run in CI');

console.log('Security regression checks passed: duplicate handlers, Android Keystore AES-GCM automatic backups, legacy backup compatibility, FLAG_SECURE, Android backup opt-out, and notification test coverage.');
