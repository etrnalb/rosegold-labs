import { requireAdmin } from "@/lib/auth";
import { formatDayTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/submit-button";
import { setInquiryStatus } from "../actions";

export default async function Inquiries() {
  await requireAdmin();
  const items = await db.wholesaleInquiry.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  if (!items.length) return <p className="text-muted">No wholesale inquiries yet. They appear here when a shop fills in the form on /wholesale.</p>;
  return (
    <ul className="space-y-4">
      {items.map((q) => (
        <li key={q.id} className={`rounded-2xl border bg-white p-5 ${q.status === "new" ? "border-rose" : "border-ink/10"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{q.business} <span className="font-normal text-muted">· {q.name}</span></p>
              <p className="text-sm"><a href={`mailto:${q.email}`} className="text-rose-deep underline">{q.email}</a>{q.phone && ` · ${q.phone}`}</p>
              <p className="text-xs text-muted">{formatDayTime(q.createdAt)}</p>
            </div>
            <form action={setInquiryStatus} className="flex gap-2">
              <input type="hidden" name="id" value={q.id} />
              <select key={q.status} name="status" defaultValue={q.status} className="input w-auto py-1.5 text-xs" aria-label="Inquiry status">
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="closed">Closed</option>
              </select>
              <SubmitButton className="rounded-full border border-ink/15 px-3 text-xs font-semibold hover:border-ink">Update</SubmitButton>
            </form>
          </div>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted">Interest</dt><dd>{q.interest}</dd></div>
            <div><dt className="text-xs text-muted">Quantity</dt><dd>{q.quantity}</dd></div>
            <div><dt className="text-xs text-muted">Scents</dt><dd>{q.scents ?? "—"}</dd></div>
          </dl>
          {q.message && <p className="mt-3 rounded-lg bg-cream p-3 text-sm whitespace-pre-wrap">{q.message}</p>}
        </li>
      ))}
    </ul>
  );
}
