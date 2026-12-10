"""Inspect qa-output/statement.pdf against qa-output/api-response.json (same session)."""
import json, os, re, sys

pdf_path = "qa-output/statement.pdf"
api = json.load(open("qa-output/api-response.json", encoding="utf-8-sig"))
size = os.path.getsize(pdf_path)
print(f"PDF size: {size:,} bytes")

from pypdf import PdfReader
reader = PdfReader(pdf_path)
print(f"pages: {len(reader.pages)}")
full_text = ""
links_total = 0
for i, page in enumerate(reader.pages):
    t = page.extract_text() or ""
    full_text += f"\n<<<PAGE {i+1}>>>\n" + t
    annots = page.get("/Annots") or []
    links = []
    for a in annots:
        o = a.get_object()
        uri = (o.get("/A") or {}).get("/URI")
        if uri: links.append(uri)
    links_total += len(links)
    print(f" page {i+1}: chars={len(t)} links={len(links)} first120={t[:120].replace(chr(10),' | ')!r}")
print(f"total link annotations: {links_total}")

def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name} {detail}")

wallet = api["wallet"]
exp_confirmed_hist = api["totals"]["confirmedHistoricalUsd"]
check("wallet address present", wallet in full_text)
check("title present", "Reward Activity Statement" in full_text)
check("CoinGecko attribution present", "Data by CoinGecko API" in full_text)
check("NVDGE verified lineage present", "NVDGE" in full_text)
check("known payout signature present", "23GHTNXz" in full_text)
check("methodology present", "METHODOLOGY" in full_text.upper())
check("stream appendix scope present", "PROTOCOL-WIDE" in full_text.upper() or "protocol-wide" in full_text.lower())
# confirmed total formatted $386.88 style
def fmt(v):
    return f"${v:,.2f}" if v is not None else "Unavailable"
check("confirmed historical total present", fmt(exp_confirmed_hist) in full_text.replace("−", "-"), f"expected {fmt(exp_confirmed_hist)}")
# every confirmed tx short prefix present?
missing = [t["txHash"][:12] for t in api["confirmed"] if t["txHash"][:12] not in full_text]
check("all confirmed tx signatures present (short)", not missing, f"missing={missing}")
missing_pot = [t["txHash"][:12] for t in api["potential"] if t["txHash"][:12] not in full_text]
print(f"info: potential signatures missing from PDF text: {len(missing_pot)} (potential rows may be itemized too)")

# Render pages with PyMuPDF if available
try:
    import fitz
    doc = fitz.open(pdf_path)
    for i, page in enumerate(doc):
        pix = page.get_pixmap(dpi=110)
        out = f"qa-output/page-{i+1}.png"
        pix.save(out)
        print(f"rendered {out} {pix.width}x{pix.height}")
except ImportError:
    print("PyMuPDF unavailable — page renders skipped")
