/**
 * Safely extract a single string value from an Express route param
 * (params are typed as string | string[] in some @types/express versions)
 */
export function param(p: string | string[]): string {
  return Array.isArray(p) ? p[0] : p;
}
