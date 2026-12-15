#!/usr/bin/env python3
"""Resolve section-level capacity and materialize meeting location eligibility."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import duckdb


HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
OUTPUTS = {
    "resolved_section_capacity": "section_id",
    "section_location_eligibility": "section_id, location_name, building_room, location_category",
}


def materialize(output_dir: Path, compare_layouts: bool) -> None:
    start = perf_counter()
    output_dir.mkdir(parents=True, exist_ok=True)
    with duckdb.connect(config={"threads": 4}) as db, TemporaryDirectory(dir=output_dir) as scratch:
        db.read_parquet(str(DATA / "scheduling_data.parquet")).create_view("scheduling_input")
        db.read_parquet(str(DATA / "building_reference.parquet")).create_view("building_input")
        # The dashboard groups by these identifying attributes. If they ever
        # vary within a section, a single fact row cannot preserve those groups.
        [(invalid,)] = db.execute("""
            SELECT count(*) FROM (
                SELECT section_id
                FROM scheduling_input
                GROUP BY section_id
                HAVING section_id IS NULL
                    OR count(DISTINCT (term_code, calendar_year, season, subject_description, course)) <> 1
            )
        """).fetchall()
        if invalid:
            raise ValueError(f"{invalid} sections lack a stable identifier or offering grain")

        db.execute((HERE / "section_capacity.sql").read_text(encoding="utf-8"))
        staged = []
        for name, order in OUTPUTS.items():
            file = Path(scratch) / f"{name}.parquet"
            db.sql(f"SELECT * FROM {name} ORDER BY {order}").write_parquet(str(file), compression="zstd")
            [(rows,)] = db.execute(f"SELECT count(*) FROM {name}").fetchall()
            staged.append((file, rows, len(db.table(name).columns)))
        for file, rows, columns in staged:
            target = output_dir / file.name
            file.replace(target)
            print(f"{target.name}: {rows:,} rows × {columns} columns, {target.stat().st_size:,} bytes")
        print(f"Preprocessing wall time: {perf_counter() - start:.2f} s")

        if compare_layouts:
            bridge = Path(scratch) / "location_flags.parquet"
            db.sql("SELECT * FROM location_flags ORDER BY section_id, location_name, building_room, location_category").write_parquet(
                str(bridge), compression="zstd"
            )
            facts = output_dir / "resolved_section_capacity.parquet"
            print(f"Separate fact and bridge files: {facts.stat().st_size + bridge.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=HERE.parent / "analytical")
    parser.add_argument("--compare-layouts", action="store_true", help="Measure the separate fact/bridge layout")
    args = parser.parse_args()
    materialize(args.output_dir, args.compare_layouts)
