/** The T4 mark: a building column with a check mark, in the brand teal. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#0f766e" />
      <path d="M18 20h13v6h-4v18h-6V26h-3z" fill="#fff" />
      <path d="m31 38 6 6 13-15" fill="none" stroke="#5eead4" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
