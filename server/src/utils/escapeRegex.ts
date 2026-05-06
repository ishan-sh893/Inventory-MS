/**
 * Escape user input used inside MongoDB $regex to reduce ReDoS / operator injection risk.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
