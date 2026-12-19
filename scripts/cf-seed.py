#!/usr/bin/env python3
"""Writes SQL that loads the catalog (products + sizes from prisma/dev.db) and a fresh admin account
into the Cloudflare D1 database. Used by scripts/cf-seed.sh; prints SQL to stdout.

Dates are converted to ISO text: the local SQLite file stores them as epoch milliseconds."""
import sqlite3, sys
from datetime import datetime, timezone

DATE_COLS = {"createdAt", "updatedAt"}

def lit(col, v):
    if v is None:
        return "NULL"
    if col in DATE_COLS and isinstance(v, (int, float)):
        v = datetime.fromtimestamp(v / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{int(v % 1000):03d}Z"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

def main(db_path, admin_email, admin_hash):
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    out = ["DELETE FROM \"Variant\";", "DELETE FROM \"Product\";"]
    for table in ("Product", "Variant"):
        cur = con.execute(f'SELECT * FROM "{table}" ORDER BY id')
        cols = [d[0] for d in cur.description]
        for row in cur:
            out.append(f'INSERT INTO "{table}" ({", ".join(chr(34) + c + chr(34) for c in cols)}) VALUES ({", ".join(lit(c, v) for c, v in zip(cols, row))});')
    now = lit("createdAt", int(datetime.now(timezone.utc).timestamp() * 1000))
    out.append('DELETE FROM "User" WHERE "isAdmin" = 1;')
    out.append(f'INSERT INTO "User" ("email", "name", "passwordHash", "isAdmin", "createdAt") VALUES ({lit("", admin_email)}, \'Admin\', {lit("", admin_hash)}, 1, {now});')
    print("\n".join(out))

if __name__ == "__main__":
    main(*sys.argv[1:4])
