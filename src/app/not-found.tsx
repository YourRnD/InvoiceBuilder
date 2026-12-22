import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card">
      <h1>Not found</h1>
      <p className="mt-2 text-muted">
        This page or record does not exist. <Link className="link" href="/invoices">Go to invoices</Link>
      </p>
    </div>
  );
}
