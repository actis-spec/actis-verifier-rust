/**
 * Paths to canonical packs for golden tests.
 * Single source of truth: design_partner_bundle/demo/h5-golden/<scenario>/.
 * Do not use public/packs or design_partner_bundle/packs.
 */

import { existsSync } from 'fs';
import { join } from 'path';

const REPO_ROOT = join(__dirname, '../../../../../');
const CANONICAL_DEMO = join(REPO_ROOT, 'design_partner_bundle/demo/h5-golden');

export const PACK_NAMES = {
  success: 'auditor_pack_success.zip',
  abort101: 'auditor_pack_101.zip',
  timeout420: 'auditor_pack_420.zip',
  tamper: 'auditor_pack_semantic_tampered.zip',
} as const;

const SCENARIO_DIR: Record<keyof typeof PACK_NAMES, string> = {
  success: 'success',
  abort101: 'policy_abort',
  timeout420: 'timeout',
  tamper: 'tamper',
};

function resolvePackPath(name: keyof typeof PACK_NAMES): string {
  const scenario = SCENARIO_DIR[name];
  const fileName = PACK_NAMES[name];
  const path = join(CANONICAL_DEMO, scenario, fileName);
  return path;
}

export function getPackPath(name: keyof typeof PACK_NAMES): string {
  return resolvePackPath(name);
}

export function packExists(name: keyof typeof PACK_NAMES): boolean {
  return existsSync(resolvePackPath(name));
}

export const GOLDEN_EXPECTATIONS = {
  success: { state: 'TRUSTED_COMPLETED' as const, integrityLabel: 'VERIFIED', outcomeLabel: 'COMPLETED' },
  abort101: { state: 'TRUSTED_ABORTED' as const, integrityLabel: 'VERIFIED', outcomeLabel: 'ABORTED' },
  timeout420: { state: 'TRUSTED_TIMEOUT' as const, integrityLabel: 'VERIFIED', outcomeLabel: 'TIMEOUT' },
  tamper: { state: 'UNTRUSTED_TAMPERED' as const, integrityLabel: 'TAMPERED', outcomeLabel: 'UNTRUSTED' },
  invalid: { state: 'UNTRUSTED_INVALID' as const, integrityLabel: 'INVALID', outcomeLabel: 'UNTRUSTED' },
} as const;
