export interface AppReleasePolicy {
  minSupportedVersionCode: number;
  latestVersionName?: string;
  updateMessage?: string;
  updateUrl?: string;
  updatedAt?: number;
}

export function isAppUpdateRequired(
  currentVersionCode: number,
  policy: AppReleasePolicy | null | undefined
): boolean {
  if (!policy) return false;
  const minCode = Number(policy.minSupportedVersionCode || 0);
  if (!Number.isFinite(minCode) || minCode <= 0) return false;
  return currentVersionCode < minCode;
}

export function compareVersionNames(a?: string, b?: string): number {
  const parse = (v?: string) =>
    String(v || '')
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n.replace(/\D.*$/, ''), 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

export function isNewerAppUpdateAvailable(
  currentVersionCode: number,
  currentVersionName: string,
  policy: AppReleasePolicy | null | undefined
): boolean {
  if (!policy) return false;
  if (isAppUpdateRequired(currentVersionCode, policy)) return true;
  const latest = policy.latestVersionName?.trim();
  if (!latest) return false;
  return compareVersionNames(latest, currentVersionName) > 0;
}
