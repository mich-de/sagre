#!/usr/bin/env python3
"""Genera data/i18n/<lingua>/<AAAA-MM>.json (EN/ES/PT) dai CSV eventi.

Traduzione locale gratuita con modelli Argos Translate (CTranslate2 +
SentencePiece), nessun servizio a pagamento e nessuna chiave:
  IT -> EN diretto, EN -> ES e EN -> PT (pivot, modelli Argos).
Modelli attesi in ~/.cache/yammit-argos/ (o $YAMMIT_ARGOS_DIR):
  translate-it_en-1_0.argosmodel
  translate-en_es-1_0.argosmodel
  translate-en_pt-1_9.argosmodel
Scaricabili da https://argos-net.com/v1/<nome>.argosmodel

Uso: python3 scripts/translate-events.py [--all]
Senza --all traduce solo eventi in corso/futuri e conserva le
traduzioni già presenti per gli altri. Incrementale: gli eventi con
hash sorgente invariato non vengono ritradotti.
Dipendenze Python: ctranslate2, sentencepiece.
"""
import csv
import hashlib
import json
import os
import re
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT_DIR = DATA / "i18n"
LEGACY_OUT = DATA / "event-translations.json"
MODEL_DIR = Path(os.environ.get("YAMMIT_ARGOS_DIR", Path.home() / ".cache/yammit-argos"))
MODELS = {
    "it_en": "translate-it_en-1_0.argosmodel",
    "en_es": "translate-en_es-1_0.argosmodel",
    "en_pt": "translate-en_pt-1_9.argosmodel",
}

PROTECT = re.compile(
    r"https?://\S+|[\w.+-]+@[\w-]+\.[\w.]+|@[\w.]+|#[\w]+|\+?\d[\d ]{7,}\d"
)
SENTENCE = re.compile(r"(?<=[.!?…])\s+(?=[A-ZÀ-Þ«\"“])")

PRE_FIXES_IT_EN = [
    (r"\btombolata scostumata\b", "cheeky bingo night (tombolata scostumata)"),
    (r"\btombola scostumata\b", "cheeky bingo (tombolata scostumata)"),
    (r"\bpresepi viventi\b", "living nativity scenes"),
    (r"\bpresepe vivente\b", "living nativity scene"),
    (r"\bpresepio vivente\b", "living nativity scene"),
    (r"\bingresso (?:gratuito|libero) fino a esaurimento (?:posti|capienza)\b", "free admission subject to availability"),
    (r"\bingresso (?:gratuito|libero)\b", "free admission"),
    (r"\bprenotazione obbligatoria\b", "booking required"),
    (r"\bposti limitati\b", "limited places"),
    (r"\bda confermare\b", "to be confirmed"),
    (r"\bmercatini di natale\b", "Christmas markets"),
    (r"\bcenone di capodanno\b", "New Year's Eve gala dinner"),
    (r"\bbabbo natale\b", "Father Christmas"),
    (r"\bfiguranti in costume\b", "performers in costume"),
    (r"\bantichi mestieri\b", "traditional crafts"),
    (r"\bscene della natività\b", "Nativity scenes"),
    (r"\bscarpe comode e abbigliamento caldo\b", "comfortable shoes and warm clothing"),
    (r"\bfamiglie e bambini\b", "families and children"),
    (r"\bcanali ufficiali\b", "official channels"),
    (r"\bnon indicat[oaie] in locandina\b", "not stated on the poster"),
    (r"\bmusica dal vivo\b", "live music"),
]

# Correzioni culturali post-traduzione (termini che il modello rende male).
FIXES = {
    "en": [
        (r"\bliving crib\b", "living nativity scene"),
        (r"\bliving cribs\b", "living nativity scenes"),
        (r"\bcrib\b", "nativity scene"),
        (r"\bcribs\b", "nativity scenes"),
        (r"\bFather Christmas\b", "Father Christmas"),
        (r"\bcheeky tombola\b", "cheeky bingo night (tombolata scostumata)"),
        (r"\bnaughty tombola\b", "cheeky bingo night (tombolata scostumata)"),
        (r"\btombola\b", "bingo"),
        (r"\bfood and wine festival\b", "food festival (sagra)"),
        (r"\bArtist lights\b", "Luci d'Artista"),
    ],
    "es": [
        (r"\bbingo atrevido\b", "bingo napolitano picante (tombolata scostumata)"),
        (r"\bbelén viviente\b", "belén viviente"),
        (r"\bLuces de artista\b", "Luci d'Artista"),
    ],
    "pt": [
        (r"\bbingo atrevido\b", "bingo napolitano atrevido (tombolata scostumata)"),
        (r"\bpresépio vivo\b", "presépio vivo"),
        (r"\bLuzes de artista\b", "Luci d'Artista"),
    ],
}

# Luogo: verbatim per Maps/riconoscimento; solo descrittori generici.
LOCATION_FIXES = {
    "en": [
        (r"^Centro storico\b", "Historic centre"),
        (r"^Centro cittadino\b", "Town centre"),
        (r"\bdavanti al Municipio\b", "in front of the Town Hall"),
        (r"\bdavanti alla chiesa\b", "in front of the church"),
        (r"\bcentro storico\b", "historic centre"),
    ],
    "es": [
        (r"^Centro storico\b", "Centro histórico"),
        (r"^Centro cittadino\b", "Centro urbano"),
        (r"\bdavanti al Municipio\b", "frente al Ayuntamiento"),
        (r"\bdavanti alla chiesa\b", "frente a la iglesia"),
        (r"\bcentro storico\b", "centro histórico"),
    ],
    "pt": [
        (r"^Centro storico\b", "Centro histórico"),
        (r"^Centro cittadino\b", "Centro da localidade"),
        (r"\bdavanti al Municipio\b", "em frente à Câmara Municipal"),
        (r"\bdavanti alla chiesa\b", "em frente à igreja"),
        (r"\bcentro storico\b", "centro histórico"),
    ],
}


def load_events():
    events = []
    for path in sorted(DATA.glob("eventi-*.csv")):
        with path.open(newline="", encoding="utf-8-sig") as fh:
            for row in csv.DictReader(fh, delimiter=";"):
                if (row.get("visibile") or "si").lower() != "si":
                    continue
                events.append(
                    {
                        "id": row["id"],
                        "title": row["titolo"],
                        "description": row.get("descrizione") or "",
                        "location": row.get("luogo") or "",
                        "start": row["inizio"],
                        "end": row.get("fine") or row["inizio"],
                    }
                )
    return events


def source_hash(event):
    raw = f"{event['title']}\n{event['description']}\n{event['location']}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


class Translator:
    def __init__(self, pair):
        import ctranslate2
        import sentencepiece as spm

        archive = MODEL_DIR / MODELS[pair]
        if not archive.exists():
            raise SystemExit(
                f"Modello mancante: {archive}\n"
                f"Scaricalo da https://argos-net.com/v1/{MODELS[pair]}"
            )
        extract = MODEL_DIR / pair
        if not (extract / "model/model.bin").exists() and not list(extract.glob("*/model/model.bin")):
            extract.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(archive) as zf:
                zf.extractall(extract)
        roots = [extract, *extract.iterdir()]
        root = next(r for r in roots if (r / "model/model.bin").exists())
        self.sp = spm.SentencePieceProcessor(model_file=str(root / "sentencepiece.model"))
        self.engine = ctranslate2.Translator(str(root / "model"), device="cpu", inter_threads=4, intra_threads=2)
        self.cache = {}
        self.sentence_cache = {}

    def translate(self, text):
        if not text.strip():
            return text
        if text in self.cache:
            return self.cache[text]
        pieces = []
        for line in text.split("\n"):
            if not line.strip():
                pieces.append("")
                continue
            protected = []

            def hold(match):
                protected.append(match.group(0))
                return f" ZX{len(protected) - 1}XZ "

            masked = PROTECT.sub(hold, line)
            sentences = [s.strip() for s in SENTENCE.split(masked) if s.strip()]
            # Cache per frase: descrizioni ricorrenti/template si traducono una volta.
            missing = [s for s in sentences if s not in self.sentence_cache]
            if missing:
                tokens = [self.sp.encode(s, out_type=str) for s in missing]
                results = self.engine.translate_batch(tokens, beam_size=2, max_batch_size=64)
                for sentence, result in zip(missing, results):
                    decoded = self.sp.decode(result.hypotheses[0]).replace('▁', ' ')
                    self.sentence_cache[sentence] = decoded.strip()
            out_sentences = [self.sentence_cache[s] for s in sentences]
            out = " ".join(out_sentences)
            for i, value in enumerate(protected):
                out = re.sub(rf"ZX\s*{i}\s*XZ", value, out)
            pieces.append(out.strip())
        result = "\n".join(pieces).strip()
        self.cache[text] = result
        return result


def fix(text, lang):
    for pattern, replacement in FIXES.get(lang, []):
        text = re.sub(pattern, replacement, text, flags=re.IGNORECASE)
    return text


def localize_location(location, lang):
    out = location
    for pattern, replacement in LOCATION_FIXES.get(lang, []):
        out = re.sub(pattern, replacement, out)
    return out


def poster_text(title, location, description):
    clean = re.sub(r"https?://\S+", "", description)
    clean = re.sub(r"\n{3,}", "\n\n", clean).strip()
    return "\n".join(part for part in [title, location, clean] if part)


def main():
    translate_all = "--all" in sys.argv
    events = load_events()
    now = datetime.now(timezone.utc)

    def is_future(event):
        try:
            end = datetime.fromisoformat(event["end"].replace("Z", "+00:00"))
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            return end >= now
        except ValueError:
            return True

    # Cache incrementale dai file lingua/mese esistenti (+ eventuale
    # vecchio file unico, migrato e poi rimosso).
    entries = {}
    if LEGACY_OUT.exists():
        entries.update(json.loads(LEGACY_OUT.read_text(encoding="utf-8")).get("events", {}))
    if OUT_DIR.exists():
        for lang in ("en", "es", "pt"):
            for path in sorted((OUT_DIR / lang).glob("*.json")) if (OUT_DIR / lang).exists() else []:
                store = json.loads(path.read_text(encoding="utf-8"))
                for key, entry in store.get("events", {}).items():
                    current = entries.setdefault(key, {"sourceHash": entry["sourceHash"], "i18n": {}})
                    current["sourceHash"] = entry["sourceHash"]
                    current["i18n"][lang] = entry["translation"]

    todo = []
    for event in events:
        key = f"{event['id']}|{event['start']}"
        current = entries.get(key)
        if current and current.get("sourceHash") == source_hash(event):
            continue
        if translate_all or is_future(event):
            todo.append(event)
    print(f"eventi totali {len(events)}, da tradurre {len(todo)}")
    if todo:
        translate_todo(todo, entries)
    write_split(events, entries)


def translate_todo(todo, entries):

    it_en = Translator("it_en")
    en_es = Translator("en_es")
    en_pt = Translator("en_pt")

    for index, event in enumerate(todo, 1):
        def pre(text):
            for pattern, replacement in PRE_FIXES_IT_EN:
                text = re.sub(pattern, replacement, text, flags=re.IGNORECASE)
            return text
        en_title = fix(it_en.translate(pre(event["title"])), "en")
        en_desc = fix(it_en.translate(pre(event["description"])), "en")
        i18n = {
            "en": {
                "title": en_title,
                "description": en_desc,
                "location": localize_location(event["location"], "en"),
                "posterText": poster_text(en_title, localize_location(event["location"], "en"), en_desc),
            }
        }
        for lang, engine in (("es", en_es), ("pt", en_pt)):
            title = fix(engine.translate(en_title), lang)
            desc = fix(engine.translate(en_desc), lang)
            location = localize_location(event["location"], lang)
            i18n[lang] = {
                "title": title,
                "description": desc,
                "location": location,
                "posterText": poster_text(title, location, desc),
            }
        entries[f"{event['id']}|{event['start']}"] = {
            "sourceHash": source_hash(event),
            "i18n": i18n,
        }
        if index % 25 == 0 or index == len(todo):
            print(f"{index}/{len(todo)}")



def write_split(events, entries):
    """Scrive solo i file lingua/mese toccati dagli eventi presenti;
    italiano resta sorgente CSV. Ogni file: {lang, month, generatedAt,
    engine, events: {id|inizio: {sourceHash, translation}}}."""
    by_file = {}
    for event in events:
        key = f"{event['id']}|{event['start']}"
        entry = entries.get(key)
        if not entry or entry.get("sourceHash") != source_hash(event):
            continue
        month = event["start"][:7]
        for lang in ("en", "es", "pt"):
            translation = entry.get("i18n", {}).get(lang)
            if translation:
                by_file.setdefault((lang, month), {})[key] = {
                    "sourceHash": entry["sourceHash"],
                    "translation": translation,
                }
    generated = datetime.now(timezone.utc).isoformat()
    total_bytes = 0
    for (lang, month), file_events in sorted(by_file.items()):
        path = OUT_DIR / lang / f"{month}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "lang": lang,
            "month": month,
            "generatedAt": generated,
            "engine": "Argos Translate locale (IT->EN, EN->ES/PT)",
            "events": file_events,
        }
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            # generatedAt cambia sempre: confronta senza quel campo per
            # non riscrivere file identici a ogni run dell'automazione.
            if path.exists():
                old = json.loads(path.read_text(encoding="utf-8"))
                if old.get("events") == file_events:
                    total_bytes += path.stat().st_size
                    continue
            path.write_text(text, encoding="utf-8")
        total_bytes += path.stat().st_size
        print(f"{lang}/{month}.json: {len(file_events)} eventi, {path.stat().st_size // 1024} KB")
    if LEGACY_OUT.exists():
        LEGACY_OUT.unlink()
        print("rimosso vecchio file unico event-translations.json")
    print(f"traduzioni totali {len(entries)} eventi, {len(by_file)} file lingua/mese, {total_bytes // 1024} KB")


if __name__ == "__main__":
    main()
