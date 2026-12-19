#!/usr/bin/env python3
"""Retention storico YammIT!: massimo 24 mesi (decisione Michele 2026-12-14).

Conserva gli eventi con data di fine >= oggi - 24 mesi (Europe/Rome).
Elimina, solo per gli eventi oltre soglia:
  - righe dai CSV mensili data/eventi-AAAA-MM.csv (file rimosso se vuoto)
  - voci dai JSON traduzioni data/i18n/<lingua>/<AAAA-MM>.json
  - locandine posters-src/*.webp.b64 non più referenziate da eventi conservati

Uso: python3 scripts/retention-24-mesi.py [--apply]
Senza --apply è un controllo a secco: stampa cosa verrebbe eliminato.
Da eseguire periodicamente (automazione fonti/deploy raggruppato) e
riferire i conteggi. Non tocca backup fuori dal repo.
"""
import csv
import json
import sys
from datetime import date
from pathlib import Path
from zoneinfo import ZoneInfo
from datetime import datetime

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
APPLY = "--apply" in sys.argv


def cutoff(today: date) -> date:
    try:
        return today.replace(year=today.year - 2)
    except ValueError:  # 29 febbraio
        return today.replace(year=today.year - 2, day=28)


def main():
    today = datetime.now(ZoneInfo("Europe/Rome")).date()
    limit = cutoff(today)
    print(f"oggi {today} Europe/Rome, soglia retention: fine evento >= {limit}")

    removed_keys = set()
    kept_posters = set()
    removed_poster_names = set()
    removed_events = 0
    removed_files = []

    for path in sorted(DATA.glob("eventi-*.csv")):
        with path.open(newline="", encoding="utf-8-sig") as fh:
            reader = csv.DictReader(fh, delimiter=";")
            fieldnames = reader.fieldnames
            rows = list(reader)
        kept = []
        for row in rows:
            end_raw = (row.get("fine") or row.get("inizio") or "")[:10]
            try:
                end = date.fromisoformat(end_raw)
            except ValueError:
                kept.append(row)
                continue
            if end < limit:
                removed_events += 1
                removed_keys.add(f"{row['id']}|{row['inizio']}")
                for poster in [row.get("locandina") or ""] + (row.get("locandine_extra") or "").split("|"):
                    poster = poster.strip().split("?")[0]
                    if poster:
                        removed_poster_names.add(Path(poster).name)
            else:
                kept.append(row)
                for poster in [row.get("locandina") or ""] + (row.get("locandine_extra") or "").split("|"):
                    poster = poster.strip().split("?")[0]
                    if poster:
                        kept_posters.add(Path(poster).name)
        if len(kept) != len(rows):
            if not kept:
                removed_files.append(str(path.relative_to(ROOT)))
                if APPLY:
                    path.unlink()
            elif APPLY:
                with path.open("w", newline="", encoding="utf-8") as fh:
                    writer = csv.DictWriter(fh, fieldnames=fieldnames, delimiter=";")
                    writer.writeheader()
                    writer.writerows(kept)

    removed_translations = 0
    i18n = DATA / "i18n"
    if i18n.exists():
        for path in sorted(i18n.glob("*/*.json")):
            store = json.loads(path.read_text(encoding="utf-8"))
            events = store.get("events", {})
            before = len(events)
            for key in list(events):
                if key in removed_keys:
                    del events[key]
            removed_translations += before - len(events)
            if before != len(events):
                if not events:
                    removed_files.append(str(path.relative_to(ROOT)))
                    if APPLY:
                        path.unlink()
                elif APPLY:
                    path.write_text(
                        json.dumps(store, ensure_ascii=False, separators=(",", ":")),
                        encoding="utf-8",
                    )

    removed_posters = []
    posters_src = ROOT / "posters-src"
    if removed_keys and posters_src.exists():
        # Solo locandine degli eventi rimossi e non condivise coi conservati:
        # senza l'elenco sorgente dei rimossi non si indovina, si confronta
        # con i riferimenti rimasti nei CSV conservati.
        for name in sorted(removed_poster_names - kept_posters):
            source = posters_src / f"{name}.b64"
            if source.exists():
                removed_posters.append(str(source.relative_to(ROOT)))
                if APPLY:
                    source.unlink()

    mode = "APPLICATA" if APPLY else "controllo a secco (usa --apply per eliminare)"
    print(f"retention 24 mesi {mode}: eventi oltre soglia {removed_events}, "
          f"traduzioni rimosse {removed_translations}, file rimossi {len(removed_files)}, "
          f"locandine rimosse {len(removed_posters)}")
    for name in removed_files:
        print(f"  - {name}")


if __name__ == "__main__":
    main()
