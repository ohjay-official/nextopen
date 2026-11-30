import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <p className="font-mono text-[13px] text-fg-3">404</p>
      <h1 className="mt-2 text-[24px] font-medium">No session at this address</h1>
      <p className="mt-2 text-[14px] text-fg-2">The page you followed doesn&apos;t exist.</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-fg px-4 text-[15px] font-medium text-ink-1">Back to the board</Link>
    </div>
  );
}
