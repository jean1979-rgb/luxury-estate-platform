import "server-only";

export const R2_REQUIRED_VARIABLES = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_URL",
] as const;

export type R2Variable =
  (typeof R2_REQUIRED_VARIABLES)[number];

export function readR2Variable(
  name: R2Variable
): string | undefined {
  const value = process.env[name];

  if (!value || !value.trim()) {
    return undefined;
  }

  return value;
}

export function getMissingR2Variables(): R2Variable[] {
  return R2_REQUIRED_VARIABLES.filter(
    name => !readR2Variable(name)
  );
}

export function isR2Configured(): boolean {
  return getMissingR2Variables().length === 0;
}
