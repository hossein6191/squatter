import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <p className="mono text-ink-3">404 · this address does not resolve</p>
      <h1 className="head mt-2 text-3xl">Nothing is registered here.</h1>
      <p className="mt-3 text-ink-2">
        <Link href="/" className="link">
          Back to the home page
        </Link>
      </p>
    </div>
  );
}
