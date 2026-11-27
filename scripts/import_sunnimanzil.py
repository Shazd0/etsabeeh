#!/usr/bin/env python3
"""Extract clean AR/ML text from Sunni Manzil ml-txt HTML into structured folders + etsabeeh catalog."""

from __future__ import annotations

import html as html_lib
import json
import re
import shutil
import unicodedata
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

# Paths
CONTENT_ROOT = Path(r"C:\Users\shhah\sunnimanzil_content")
ML_TXT = CONTENT_ROOT / "html" / "Html151226" / "Html151226" / "ml-txt"
SEARCH = CONTENT_ROOT / "html" / "Html151226" / "Html151226" / "gen" / "search"
ORGANIZED = CONTENT_ROOT / "organized"
STRUCTURED = CONTENT_ROOT / "structured"
APP_PUBLIC = Path(__file__).resolve().parents[1] / "public" / "content" / "sunnimanzil"

SKIP_DIRS = {"search"}

ARABIC_RE = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
MALAYALAM_RE = re.compile(r"[\u0D00-\u0D7F]")
LATIN_WORD_RE = re.compile(r"[A-Za-z]{3,}")
NUMBER_DIV_RE = re.compile(r'class=["\']number["\'][^>]*>\s*&nbsp;?\s*(\d+)\s*&nbsp;?', re.I)
NUMBER_LOOSE_RE = re.compile(r"(?:&nbsp;|\s)*(\d{1,4})(?:&nbsp;|\s)*(?:</div>|$)")
SLUG_SAFE = re.compile(r"[^a-zA-Z0-9\u0600-\u06FF\u0D00-\u0D7F\-]+")

# Sunni Manzil folder → etsabeeh Category
FOLDER_TO_CATEGORY = {
    "swalath": "swalath",
    "moulid": "mowlid",
    "dikr": "daily",
    "salah": "daily",
    "aurad": "daily",
    "baith": "swalath",
    "hajj": "hajj-umrah",
    "quran": "quran",
    "quthbiyath": "custom",
    "article": "custom",
    "others": "custom",
    "monthdays": "daily",
}


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s or "")


def clean_ws(s: str) -> str:
    s = html_lib.unescape(s)
    s = s.replace("\xa0", " ").replace("\u200c", "").replace("\u200d", "")
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def count_script(text: str, regex: re.Pattern[str]) -> int:
    return len(regex.findall(text))


def split_scripts(text: str) -> dict[str, str]:
    """Split mixed text into arabic / malayalam / latin runs."""
    text = clean_ws(text)
    if not text:
        return {"arabic": "", "malayalam": "", "english": ""}

    ar_parts: list[str] = []
    ml_parts: list[str] = []
    en_parts: list[str] = []
    current: list[str] = []
    mode: str | None = None

    def flush() -> None:
        nonlocal current, mode
        if not current or mode is None:
            current = []
            mode = None
            return
        chunk = clean_ws("".join(current))
        if not chunk:
            current = []
            mode = None
            return
        if mode == "ar":
            ar_parts.append(chunk)
        elif mode == "ml":
            ml_parts.append(chunk)
        else:
            en_parts.append(chunk)
        current = []
        mode = None

    for ch in text:
        if ARABIC_RE.match(ch):
            new_mode = "ar"
        elif MALAYALAM_RE.match(ch):
            new_mode = "ml"
        elif ch.isalpha() and ch.isascii():
            new_mode = "en"
        else:
            # punctuation / digits / spaces stay in current run
            if mode is not None:
                current.append(ch)
            continue
        if mode is None:
            mode = new_mode
            current.append(ch)
        elif mode == new_mode:
            current.append(ch)
        else:
            flush()
            mode = new_mode
            current.append(ch)
    flush()

    return {
        "arabic": clean_ws("\n".join(ar_parts)),
        "malayalam": clean_ws("\n".join(ml_parts)),
        "english": clean_ws(" ".join(en_parts)),
    }


def slugify(name: str, fallback: str) -> str:
    base = Path(name).stem
    base = base.strip().lower()
    base = SLUG_SAFE.sub("-", base)
    base = re.sub(r"-{2,}", "-", base).strip("-")
    if not base:
        base = fallback
    return base[:80]


def map_category(folder: str, title_en: str, title_ml: str) -> tuple[str, str | None]:
    """Return (category, specialDay?)."""
    blob = f"{title_en} {title_ml} {folder}".lower()
    special: str | None = None
    if any(k in blob for k in ("ramadan", "നോമ്പ്", "രമദാൻ", "രമളാൻ", "nomb")):
        return "ramadan", "ramadan"
    if any(k in blob for k in ("friday", "jumua", "jumu", "വെള്ളി", "ജുമുഅ")):
        return "friday", "friday"
    if any(k in blob for k in ("laylat", "qadr", "ലൈലതുൽ", "ഖദ്ർ")):
        return "laylatul-qadr", "laylatul-qadr"
    if any(k in blob for k in ("morning", "പ്രഭാത", "സുബഹ്", "asbah")):
        return "morning", None
    if any(k in blob for k in ("evening", "പ്രദോഷ", "amsay")):
        return "evening", None
    if folder == "monthdays":
        if "arafa" in blob or "അറഫ" in blob:
            return "arafa", None
        return "daily", None
    return FOLDER_TO_CATEGORY.get(folder, "custom"), special


class ContentExtractor(HTMLParser):
    """Extract header title + content paragraphs with optional targets."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_ml = ""
        self.blocks: list[dict[str, Any]] = []
        self._in_header_ml = False
        self._in_content = False
        self._in_p = False
        self._in_number = False
        self._in_skip = False
        self._depth_skip = 0
        self._buf: list[str] = []
        self._num_buf: list[str] = []
        self._current_target: int | None = None
        self._div_stack: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        classes = ad.get("class", "").split()
        if tag in ("script", "style"):
            self._in_skip = True
            self._depth_skip = 1
            return
        if self._in_skip:
            if tag == "script" or tag == "style":
                self._depth_skip += 1
            return

        if tag == "div":
            self._div_stack.append(ad.get("class", ""))
            if "bottom-pane" in classes or "bottom-opt" in classes or ad.get("id") in (
                "zoom",
                "counter",
                "bottom-opt",
            ):
                self._in_skip = True
                self._depth_skip = 1
                return
            if "number" in classes:
                self._in_number = True
                self._num_buf = []
                return
            if "content" in classes:
                self._in_content = True
                return
            if "header-txt" in classes or "hd" in classes:
                return

        if tag == "span" and "ml" in classes:
            # header title
            if not self._in_content:
                self._in_header_ml = True
                self._buf = []
            return

        if tag == "hr" and self._in_content:
            self._flush_paragraph()
            return

        if tag == "p" and self._in_content:
            self._flush_paragraph()
            self._in_p = True
            self._buf = []
            self._current_target = None
            return

        if tag == "br" and self._in_p:
            self._buf.append("\n")
            return

    def handle_endtag(self, tag: str) -> None:
        if self._in_skip:
            if tag in ("script", "style", "div"):
                self._depth_skip -= 1
                if self._depth_skip <= 0:
                    self._in_skip = False
                    self._depth_skip = 0
                    if tag == "div" and self._div_stack:
                        self._div_stack.pop()
            return

        if tag == "span" and self._in_header_ml:
            self.title_ml = clean_ws("".join(self._buf))
            self._in_header_ml = False
            self._buf = []
            return

        if tag == "div":
            if self._in_number:
                raw = clean_ws("".join(self._num_buf))
                m = re.search(r"(\d{1,4})", raw)
                if m:
                    self._current_target = int(m.group(1))
                self._in_number = False
                self._num_buf = []
            if self._div_stack:
                self._div_stack.pop()
            classes = self._div_stack[-1] if self._div_stack else ""
            if "content" in classes.split() or (not self._div_stack and self._in_content):
                pass
            # end of content div
            if tag == "div" and self._in_content and not any(
                "content" in c.split() for c in self._div_stack
            ):
                self._flush_paragraph()
                self._in_content = False
            return

        if tag == "p" and self._in_p:
            self._flush_paragraph()
            self._in_p = False
            return

    def handle_data(self, data: str) -> None:
        if self._in_skip:
            return
        if self._in_number:
            self._num_buf.append(data)
            return
        if self._in_header_ml or self._in_p:
            self._buf.append(data)

    def _flush_paragraph(self) -> None:
        text = clean_ws("".join(self._buf))
        self._buf = []
        if not text:
            self._current_target = None
            return
        # inline number fallback
        target = self._current_target
        inline = re.search(r"(?:&nbsp;|\s){2,}(\d{1,3})\s*$", text)
        if target is None and inline:
            target = int(inline.group(1))
            text = text[: inline.start()].strip()
        # strip lone "ICF" footers
        if text.upper() in ("ICF", "I.C.F"):
            self._current_target = None
            return
        parts = split_scripts(text)
        if not parts["arabic"] and not parts["malayalam"]:
            # keep short english notes only if meaningful
            if len(parts["english"]) < 8:
                self._current_target = None
                return
        self.blocks.append(
            {
                "arabic": parts["arabic"],
                "malayalam": parts["malayalam"],
                "english": parts["english"],
                "target": target,
                "raw": text,
            }
        )
        self._current_target = None


def parse_html_file(path: Path) -> dict[str, Any]:
    raw = path.read_text(encoding="utf-8", errors="ignore")
    # Pre-extract number divs that sit inside p after text (parser handles)
    # Cut bottom chrome early for speed/robustness
    cut = re.search(r'class=["\']bottom-pane["\']', raw, re.I)
    if cut:
        raw = raw[: cut.start()]
    parser = ContentExtractor()
    try:
        parser.feed(raw)
        parser.close()
    except Exception:
        pass

    # Fallback: if no blocks, strip tags from .content
    if not parser.blocks:
        m = re.search(r'<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)$', raw, re.I)
        body = m.group(1) if m else raw
        body = re.sub(r"<script[\s\S]*?</script>", "", body, flags=re.I)
        body = re.sub(r"<style[\s\S]*?</style>", "", body, flags=re.I)
        # split on hr or p
        chunks = re.split(r"<hr\s*/?>|</p>", body, flags=re.I)
        for chunk in chunks:
            # number
            nm = NUMBER_DIV_RE.search(chunk)
            target = int(nm.group(1)) if nm else None
            text = re.sub(r"<[^>]+>", " ", chunk)
            text = clean_ws(text)
            if not text or text.upper() in ("ICF", "I.C.F"):
                continue
            parts = split_scripts(text)
            if parts["arabic"] or parts["malayalam"] or len(parts["english"]) >= 8:
                parser.blocks.append(
                    {
                        "arabic": parts["arabic"],
                        "malayalam": parts["malayalam"],
                        "english": parts["english"],
                        "target": target,
                        "raw": text,
                    }
                )

    if not parser.title_ml:
        hm = re.search(
            r'<span[^>]*class="[^"]*\bml\b[^"]*"[^>]*>([\s\S]*?)</span>',
            raw,
            re.I,
        )
        if hm:
            parser.title_ml = clean_ws(re.sub(r"<[^>]+>", " ", hm.group(1)))

    return {"title_ml": parser.title_ml, "blocks": parser.blocks}


def _norm_title(s: str) -> str:
    s = clean_ws(s).lower()
    s = re.sub(r"[^a-z0-9\u0d00-\u0d7f]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def parse_indexes() -> tuple[dict[str, str], dict[str, str], dict[str, str]]:
    """Return (pdf_id -> en_title, html_rel -> en_title, html_rel -> pdf_id)."""
    pdf_to_en: dict[str, str] = {}
    path_to_en: dict[str, str] = {}
    path_to_pdf: dict[str, str] = {}

    def grab_title(chunk: str) -> str:
        return clean_ws(re.sub(r"<[^>]+>", " ", chunk))

    en_pdf = SEARCH / "en-pdf.htm"
    if en_pdf.exists():
        t = en_pdf.read_text(encoding="utf-8", errors="ignore")
        # Malformed markup often closes with </td> instead of </a>
        for m in re.finditer(
            r'<a\s+href=["\']andromo://pdf(\d+)["\']\s*>([\s\S]*?)</(?:a|td)>',
            t,
            re.I,
        ):
            title = grab_title(m.group(2))
            if title:
                pdf_to_en[m.group(1)] = title

        for m in re.finditer(
            r'href=["\'](?:\.\./)*\.\./en-txt/([^"\']+\.html)["\']\s*>([\s\S]*?)</(?:a|td)>',
            t,
            re.I,
        ):
            rel = m.group(1).replace("\\", "/").lower()
            path_to_en[rel] = grab_title(m.group(2))

    en_txt = SEARCH / "en-txt.htm"
    if en_txt.exists():
        t = en_txt.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(
            r'href=["\'](?:\.\./)*\.\./en-txt/([^"\']+\.html)["\']\s*>([\s\S]*?)</(?:a|td)>',
            t,
            re.I,
        ):
            rel = m.group(1).replace("\\", "/").lower()
            path_to_en[rel] = grab_title(m.group(2))
        for m in re.finditer(
            r'href=["\'](?:\.\./)*\.\./en-txt/([^"\']+\.html)["\'][\s\S]{0,500}?pdf(\d{4,})',
            t,
            re.I,
        ):
            path_to_pdf[m.group(1).replace("\\", "/").lower()] = m.group(2)

    ml_txt = SEARCH / "ml-txt.htm"
    if ml_txt.exists():
        t = ml_txt.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(
            r'href=["\'](?:\.\./)*\.\./ml-txt/([^"\']+\.html)["\']([\s\S]{0,800}?)(?=<tr|$)',
            t,
            re.I,
        ):
            rel = m.group(1).replace("\\", "/").lower()
            chunk = m.group(2)
            pm = re.search(r"andromo://pdf(\d+)", chunk, re.I)
            if pm:
                path_to_pdf[rel] = pm.group(1)
            em = re.search(
                r'display:\s*none[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)</(?:a|td)>',
                chunk,
                re.I,
            )
            if em:
                hidden = grab_title(em.group(1))
                if hidden and (LATIN_WORD_RE.search(hidden) or len(hidden) > 3):
                    path_to_en.setdefault(rel, hidden)

        for m in re.finditer(
            r'href=["\'](?:\.\./)*\.\./ml-txt/([^"\']+\.html)["\']\s*>([\s\S]*?)</(?:a|td)>',
            t,
            re.I,
        ):
            rel = m.group(1).replace("\\", "/").lower()
            title = grab_title(m.group(2))
            if LATIN_WORD_RE.search(title):
                path_to_en.setdefault(rel, title)

    # Title-normalize map: en title → pdf id (for fuzzy join)
    en_norm_to_pdf: dict[str, str] = {}
    for pid, title in pdf_to_en.items():
        key = _norm_title(title)
        if key:
            en_norm_to_pdf[key] = pid

    # Join html paths to pdf ids via shared English titles
    for rel, title in list(path_to_en.items()):
        if rel in path_to_pdf:
            continue
        key = _norm_title(title)
        if key in en_norm_to_pdf:
            path_to_pdf[rel] = en_norm_to_pdf[key]
        else:
            # token overlap fallback
            tokens = set(key.split())
            best_pid = None
            best_score = 0
            for et, pid in en_norm_to_pdf.items():
                etoks = set(et.split())
                if not etoks or not tokens:
                    continue
                score = len(tokens & etoks) / max(len(tokens | etoks), 1)
                if score > best_score and score >= 0.55:
                    best_score = score
                    best_pid = pid
            if best_pid:
                path_to_pdf[rel] = best_pid

    # Also map ml-txt paths that mirror en-txt paths (same relative path)
    for rel in list(path_to_en.keys()):
        # en-txt and ml-txt often share filenames under aurad/, dikr/, etc.
        pass

    return pdf_to_en, path_to_en, path_to_pdf


def organized_pdf_index() -> dict[str, str]:
    """pdf numeric id -> filename."""
    out: dict[str, str] = {}
    if not ORGANIZED.exists():
        return out
    for p in ORGANIZED.rglob("*.pdf"):
        m = re.match(r"Pdf(\d+)", p.name, re.I)
        if m:
            out[m.group(1)] = p.name
    return out


def quality_ok(blocks: list[dict[str, Any]], title_ml: str) -> bool:
    if title_ml and count_script(title_ml, MALAYALAM_RE) >= 3:
        return True
    ar = sum(count_script(b.get("arabic", ""), ARABIC_RE) for b in blocks)
    ml = sum(count_script(b.get("malayalam", ""), MALAYALAM_RE) for b in blocks)
    if ar >= 20 or ml >= 20:
        return True
    if ar + ml >= 10 and blocks:
        return True
    return False


def build_full_txt(meta: dict[str, Any], sections: list[dict[str, Any]]) -> str:
    lines = [
        f"TITLE_EN: {meta.get('titleEn') or ''}",
        f"TITLE_ML: {meta.get('titleMl') or ''}",
        f"PDF: {meta.get('sourcePdf') or 'none'}",
        f"CATEGORY: {meta.get('smCategory')}",
        f"APP_CATEGORY: {meta.get('appCategory')}",
        "",
    ]
    for sec in sections:
        lines.append(f"=== SECTION {sec['index']} ===")
        if sec.get("arabic"):
            lines.append("[AR]")
            lines.append(sec["arabic"])
        if sec.get("malayalam"):
            lines.append("[ML]")
            lines.append(sec["malayalam"])
        if sec.get("english"):
            lines.append("[EN]")
            lines.append(sec["english"])
        if sec.get("target") is not None:
            lines.append(f"TARGET: {sec['target']}")
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def to_zikr(item: dict[str, Any]) -> dict[str, Any]:
    sections = item["sections"]
    arabic_parts = [s["arabic"] for s in sections if s.get("arabic")]
    ml_parts = [s["malayalam"] for s in sections if s.get("malayalam")]
    full_ar = "\n\n".join(arabic_parts)
    full_ml = "\n\n".join(ml_parts)
    first_ar = arabic_parts[0] if arabic_parts else (item.get("titleMl") or item.get("titleEn") or "")
    preview = first_ar[:180] + ("…" if len(first_ar) > 180 else "")

    targets = [s["target"] for s in sections if s.get("target")]
    multi = len(sections) > 1 or len(full_ar) > 220
    mode = "reader" if multi or not targets else "counter"
    target = 1 if mode == "reader" else (targets[0] if targets else 1)

    zikr: dict[str, Any] = {
        "id": item["id"],
        "title": item.get("titleEn") or item.get("titleMl") or item["id"],
        "titleMl": item.get("titleMl") or "",
        "arabic": preview if mode == "reader" else (first_ar or preview),
        "transliteration": "",
        "meaning": item.get("titleEn") or item.get("titleMl") or "",
        "meaningMl": item.get("titleMl") or "",
        "target": target,
        "count": 0,
        "category": item["appCategory"],
        "mode": mode,
        "collection": "sunnimanzil",
        "notes": f"Sunni Manzil · {item['smCategory']}"
        + (f" · {item['sourcePdf']}" if item.get("sourcePdf") else ""),
        "smCategory": item["smCategory"],
        "sourcePdf": item.get("sourcePdf"),
        "sourceHtml": item.get("sourceHtml"),
    }
    if item.get("specialDay"):
        zikr["specialDay"] = item["specialDay"]
    if mode == "reader":
        zikr["fullText"] = full_ar or full_ml
        if full_ml:
            zikr["fullTextMl"] = full_ml
    slim_sections = []
    for s in sections:
        entry: dict[str, Any] = {"index": s["index"], "arabic": s.get("arabic") or ""}
        if s.get("malayalam"):
            entry["malayalam"] = s["malayalam"]
        if s.get("english"):
            entry["english"] = s["english"]
        if s.get("target") is not None:
            entry["target"] = s["target"]
        slim_sections.append(entry)
    if slim_sections:
        zikr["sections"] = slim_sections
    return zikr


def main() -> None:
    print("Parsing indexes…")
    pdf_to_en, path_to_en, path_to_pdf = parse_indexes()
    org_pdfs = organized_pdf_index()
    print(f"  pdf titles: {len(pdf_to_en)}, path titles: {len(path_to_en)}, path→pdf: {len(path_to_pdf)}")
    print(f"  organized pdfs: {len(org_pdfs)}")

    if STRUCTURED.exists():
        shutil.rmtree(STRUCTURED)
    APP_PUBLIC.mkdir(parents=True, exist_ok=True)
    for old in APP_PUBLIC.glob("*"):
        if old.is_file():
            old.unlink()
        elif old.is_dir():
            shutil.rmtree(old)

    (STRUCTURED / "by_category").mkdir(parents=True)
    (STRUCTURED / "by_pdf").mkdir(parents=True)
    (STRUCTURED / "reports").mkdir(parents=True)

    catalog_entries: list[dict[str, Any]] = []
    zikrs_by_cat: dict[str, list[dict[str, Any]]] = defaultdict(list)
    skipped: list[dict[str, Any]] = []
    matched_pdf_ids: set[str] = set()
    used_slugs: dict[str, int] = defaultdict(int)

    html_files = sorted(
        p
        for p in ML_TXT.rglob("*.html")
        if p.is_file() and p.parent.name.lower() not in SKIP_DIRS and "search" not in p.parts
    )
    print(f"Scanning {len(html_files)} HTML files…")

    for path in html_files:
        rel = path.relative_to(ML_TXT).as_posix()
        folder = path.parent.name.lower()
        if folder in SKIP_DIRS:
            continue

        parsed = parse_html_file(path)
        blocks = parsed["blocks"]
        title_ml = parsed["title_ml"]

        if not quality_ok(blocks, title_ml):
            skipped.append({"path": rel, "reason": "low_quality", "blocks": len(blocks)})
            continue

        rel_key = rel.lower()
        pdf_id = path_to_pdf.get(rel_key)
        title_en = path_to_en.get(rel_key, "")
        if pdf_id and pdf_id in pdf_to_en:
            title_en = title_en or pdf_to_en[pdf_id]
        if not title_en:
            # derive from filename
            title_en = Path(path.name).stem
            title_en = re.sub(r"^\d+[\-\s]*", "", title_en)
            title_en = title_en.replace("-", " ").strip().title() or folder.title()

        # Fuzzy match organized PDF by English title / stem tokens
        if not pdf_id or pdf_id not in org_pdfs:
            title_key = _norm_title(title_en)
            stem_key = _norm_title(re.sub(r"^\d+[\-\s]*", "", path.stem))
            best_pid, best_score = None, 0.0
            for pid, fname in org_pdfs.items():
                # Pdf68061-badriyyath-manqusiya.pdf → tokens
                body = re.sub(r"^Pdf\d+-?", "", fname, flags=re.I)
                body = body.rsplit(".", 1)[0]
                fkey = _norm_title(body)
                for cand in (title_key, stem_key):
                    if not cand or not fkey:
                        continue
                    ct, ft = set(cand.split()), set(fkey.split())
                    if not ct or not ft:
                        continue
                    score = len(ct & ft) / max(len(ct | ft), 1)
                    # boost exact substring
                    if cand in fkey or fkey in cand:
                        score = max(score, 0.7)
                    if score > best_score:
                        best_score, best_pid = score, pid
            if best_pid and best_score >= 0.5:
                pdf_id = best_pid

        source_pdf = ""
        if pdf_id and pdf_id in org_pdfs:
            matched_pdf_ids.add(pdf_id)
            source_pdf = org_pdfs[pdf_id]
            if not title_en and pdf_id in pdf_to_en:
                title_en = pdf_to_en[pdf_id]
        elif pdf_id and pdf_id in pdf_to_en:
            # known id but file not in organized — still record id in notes via synthetic name
            source_pdf = f"Pdf{pdf_id}.pdf"

        app_cat, special = map_category(folder, title_en, title_ml)
        base_slug = slugify(path.stem, folder)
        used_slugs[f"{folder}/{base_slug}"] += 1
        n = used_slugs[f"{folder}/{base_slug}"]
        slug = base_slug if n == 1 else f"{base_slug}-{n}"
        item_id = f"sm-{folder}-{slug}"

        sections: list[dict[str, Any]] = []
        for i, b in enumerate(blocks, start=1):
            sec = {
                "index": i,
                "arabic": b.get("arabic") or "",
                "malayalam": b.get("malayalam") or "",
                "english": b.get("english") or "",
            }
            if b.get("target") is not None:
                sec["target"] = b["target"]
            # drop empty section shells
            if not sec["arabic"] and not sec["malayalam"] and not sec["english"]:
                continue
            sections.append(sec)

        if not sections:
            skipped.append({"path": rel, "reason": "no_sections"})
            continue

        meta = {
            "id": item_id,
            "slug": slug,
            "titleEn": title_en,
            "titleMl": title_ml,
            "smCategory": folder,
            "appCategory": app_cat,
            "specialDay": special,
            "sourcePdf": source_pdf or None,
            "pdfId": pdf_id,
            "sourceHtml": rel,
            "sectionCount": len(sections),
        }

        out_dir = STRUCTURED / "by_category" / folder / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (out_dir / "sections.json").write_text(
            json.dumps(sections, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (out_dir / "full.txt").write_text(
            build_full_txt(meta, sections), encoding="utf-8"
        )

        if source_pdf:
            pdf_dir = STRUCTURED / "by_pdf" / Path(source_pdf).stem
            pdf_dir.mkdir(parents=True, exist_ok=True)
            for name in ("meta.json", "sections.json", "full.txt"):
                shutil.copy2(out_dir / name, pdf_dir / name)

        entry = {**meta, "sections": sections}
        catalog_entries.append(entry)
        zikrs_by_cat[app_cat].append(to_zikr(entry))

    # Master catalog (structured)
    catalog = {
        "meta": {
            "source": "Sunni Manzil ml-txt HTML",
            "totalItems": len(catalog_entries),
            "skipped": len(skipped),
            "organizedPdfs": len(org_pdfs),
            "matchedPdfs": len(matched_pdf_ids),
        },
        "items": [
            {
                "id": e["id"],
                "titleEn": e["titleEn"],
                "titleMl": e["titleMl"],
                "smCategory": e["smCategory"],
                "appCategory": e["appCategory"],
                "sourcePdf": e.get("sourcePdf"),
                "sourceHtml": e.get("sourceHtml"),
                "sectionCount": e["sectionCount"],
            }
            for e in catalog_entries
        ],
    }
    (STRUCTURED / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    unmatched = sorted(set(org_pdfs) - matched_pdf_ids)
    coverage_lines = [
        "# Coverage report",
        "",
        f"- HTML items imported: **{len(catalog_entries)}**",
        f"- Skipped HTML: **{len(skipped)}**",
        f"- Organized PDFs: **{len(org_pdfs)}**",
        f"- PDFs matched to HTML: **{len(matched_pdf_ids)}**",
        f"- PDFs without clean HTML (not imported — avoid garbled text): **{len(unmatched)}**",
        "",
        "## Unmatched PDFs",
        "",
    ]
    for pid in unmatched:
        coverage_lines.append(f"- `{org_pdfs[pid]}`")
    (STRUCTURED / "reports" / "coverage.md").write_text(
        "\n".join(coverage_lines) + "\n", encoding="utf-8"
    )
    (STRUCTURED / "reports" / "skipped.json").write_text(
        json.dumps(skipped, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # App public catalog — index + per app-category files
    all_zikrs: list[dict[str, Any]] = []
    index_cats: dict[str, int] = {}
    for cat, items in sorted(zikrs_by_cat.items()):
        index_cats[cat] = len(items)
        all_zikrs.extend(items)
        (APP_PUBLIC / f"{cat}.json").write_text(
            json.dumps({"category": cat, "items": items}, ensure_ascii=False),
            encoding="utf-8",
        )

    index = {
        "version": 1,
        "collection": "sunnimanzil",
        "total": len(all_zikrs),
        "categories": index_cats,
        "files": [f"{c}.json" for c in sorted(zikrs_by_cat.keys())],
    }
    (APP_PUBLIC / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    # Also a combined file for simple load (may be large)
    (APP_PUBLIC / "all.json").write_text(
        json.dumps({"collection": "sunnimanzil", "items": all_zikrs}, ensure_ascii=False),
        encoding="utf-8",
    )

    print(f"Done. Items={len(catalog_entries)} skipped={len(skipped)}")
    print(f"Structured → {STRUCTURED}")
    print(f"App catalog → {APP_PUBLIC}")
    print(f"Matched PDFs {len(matched_pdf_ids)}/{len(org_pdfs)}")
    print("Categories:", dict(index_cats))


if __name__ == "__main__":
    main()
