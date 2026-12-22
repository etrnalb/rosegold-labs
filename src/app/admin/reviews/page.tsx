import { requireAdmin } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { publicName } from "@/lib/public-name";
import { Stars } from "@/components/stars";
import { ConfirmButton, SubmitButton } from "@/components/submit-button";
import { approveReview, removeReview } from "../actions";

export default async function AdminReviews() {
  await requireAdmin();
  const reviews = await db.review.findMany({
    orderBy: [{ approved: "asc" }, { createdAt: "desc" }],
    take: 200,
    include: { product: { select: { name: true } }, user: { select: { name: true, email: true } } },
  });
  return (
    <>
      <p className="max-w-2xl text-sm text-muted">
        Reviews show in the store after you approve them. Approve honest ones even when they&apos;re critical: a federal rule (16 CFR 465.7) says a store
        can&apos;t hide reviews for being negative and show the rest as if they were all of them. It&apos;s fine to remove spam, abuse, someone&apos;s private
        details, or clearly false claims (like a bar healing something), whatever the star rating.
      </p>
      {reviews.length === 0 && <p className="mt-6 text-muted">No reviews yet.</p>}
      <ul className="mt-6 space-y-4">
        {reviews.map((r) => (
          <li key={r.id} className={`rounded-2xl border bg-white p-5 ${r.approved ? "border-ink/10" : "border-rose"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{r.product.name} <Stars rating={r.rating} /></p>
                <p className="text-xs text-muted wrap-anywhere">{r.user.name} · {r.user.email} · {formatDay(r.createdAt)} · shown as {publicName(r.user.name)}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.approved ? "bg-emerald-100 text-emerald-800" : "bg-blush text-rose-deep"}`}>{r.approved ? "In the store" : "Waiting for you"}</span>
            </div>
            <p className="mt-3 font-semibold">{r.title}</p>
            <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{r.body}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!r.approved && (
                <form action={approveReview}>
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton className="btn-primary px-4 py-2">Approve</SubmitButton>
                </form>
              )}
              <form action={removeReview}>
                <input type="hidden" name="id" value={r.id} />
                <ConfirmButton question="Remove this review for good?" yes="Yes, remove" className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Remove</ConfirmButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
