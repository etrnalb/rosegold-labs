import { requireAdmin } from "@/lib/auth";
import { shopDate } from "@/lib/dates";
import { readPeriod, salesCsv } from "@/lib/sales";
import { salesIn } from "@/lib/sales-data";

export async function GET(req: Request) {
  await requireAdmin();
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const period = readPeriod(params, shopDate(new Date()));
  return new Response(salesCsv(await salesIn(period)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rose-gold-labs-sales-${period.from}-to-${period.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
