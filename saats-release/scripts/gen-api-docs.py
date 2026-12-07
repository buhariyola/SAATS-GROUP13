"""Generates the endpoint table in docs/API_Documentation.md directly from the Express route files,
so the documented access rules always match the code."""
import re, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MOUNT = {"authRouter": "/api/auth", "academicRouter": "/api", "extendedRouter": "/api", "adminRouter": "/api/admin"}
FILES = ["backend/src/routes/auth.ts", "backend/src/routes/academic.ts", "backend/src/routes/extended.ts", "backend/src/routes/admin.ts"]
ROUTE = re.compile(r"(authRouter|academicRouter|extendedRouter|adminRouter)\.(get|post|patch|put|delete)\(\s*'([^']+)'")
GUARD = re.compile(r"requireAuth\(\s*(\[[^\]]*\])?\s*\)")

rows = []
for f in FILES:
    src = (ROOT / f).read_text()
    matches = list(ROUTE.finditer(src))
    for i, m in enumerate(matches):
        router, method, path = m.group(1), m.group(2).upper(), m.group(3)
        end = matches[i + 1].start() if i + 1 < len(matches) else len(src)
        window = src[m.start():min(end, m.start() + 600)]
        g = GUARD.search(window)
        if router == "adminRouter":
            access = "Administrator"
        elif g is None:
            access = "Public"
        elif g.group(1):
            roles = re.findall(r"'(\w+)'", g.group(1))
            access = ", ".join(r.capitalize() for r in roles)
        else:
            access = "Any signed-in user"
        rows.append((method, MOUNT[router] + path, access, f.split("/")[-1]))

rows.sort(key=lambda r: (r[1], r[0]))
table = ["| Method | Path | Access | Defined in |", "|---|---|---|---|"]
table += [f"| `{m}` | `{p}` | {a} | `{f}` |" for m, p, a, f in rows]
body = "\n".join(table)

out = ROOT / "docs" / "API_Documentation.md"
head = (ROOT / "scripts" / "api-doc-head.md").read_text() if (ROOT / "scripts" / "api-doc-head.md").exists() else ""
out.write_text(head.replace("{{ENDPOINT_TABLE}}", body) + "\n")
print(f"generated {len(rows)} endpoints -> {out.relative_to(ROOT)}")
