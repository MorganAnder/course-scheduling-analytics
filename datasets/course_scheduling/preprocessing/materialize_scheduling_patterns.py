#!/usr/bin/env python3
"""Materialize course scheduling patterns from the versioned Parquet inputs."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import duckdb


HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
OUTPUT_DIR = HERE.parent / "analytical"
PATTERN_ORDER = "course_identifier, course_subject, building, classroom, meeting_days, start_time, end_time"
OUTPUTS = {
    "course_pattern_consistency": f"pattern_type, {PATTERN_ORDER}",
    "course_pattern_denominators": "course_identifier, denominator_type",
}
PATTERN_FIELDS = {
    "classroom": "building, classroom",
    "building": "building",
    "day": "meeting_days",
    "time": "start_time, end_time",
    "combined": "meeting_days, start_time, end_time",
}


def materialize(output_dir: Path, compare_layouts: bool) -> None:
    start = perf_counter()
    output_dir.mkdir(parents=True, exist_ok=True)
    with duckdb.connect(config={"threads": 4}) as db, TemporaryDirectory(dir=output_dir) as scratch:
        db.read_parquet(str(DATA / "scheduling_data.parquet")).create_view("scheduling_input")
        db.read_parquet(str(DATA / "building_reference.parquet")).create_view("building_input")
        db.execute((HERE / "scheduling_patterns.sql").read_text(encoding="utf-8"))

        [(invalid,)] = db.execute("""
            SELECT count(*) FROM course_pattern_consistency
            WHERE eligible_terms IS NULL OR eligible_sections IS NULL
                OR eligible_terms <= 0 OR eligible_sections <= 0
                OR matching_terms NOT BETWEEN 0 AND eligible_terms
                OR matching_sections NOT BETWEEN 0 AND eligible_sections
        """).fetchall()
        if invalid:
            raise ValueError(f"Found {invalid} patterns with missing or invalid eligibility counts")

        staged = []
        for table, order in OUTPUTS.items():
            file = Path(scratch) / f"{table}.parquet"
            db.sql(f"SELECT * FROM {table} ORDER BY {order}").write_parquet(str(file), compression="zstd")
            [(rows,)] = db.execute(f"SELECT count(*) FROM {table}").fetchall()
            staged.append((file, rows, len(db.table(table).columns)))

        for file, rows, columns in staged:
            target = output_dir / file.name
            file.replace(target)
            print(f"{target.name}: {rows:,} rows × {columns} columns, {target.stat().st_size:,} bytes")

        print(f"Preprocessing wall time: {perf_counter() - start:.2f} s")
        if compare_layouts:
            total_size = 0
            for kind, fields in PATTERN_FIELDS.items():
                file = Path(scratch) / f"{kind}.parquet"
                db.sql(f"""
                    SELECT course_identifier, course_subject, {fields},
                        matching_terms, matching_sections, eligible_terms, eligible_sections
                    FROM course_pattern_consistency
                    WHERE pattern_type = '{kind}'
                    ORDER BY course_identifier, course_subject, {fields}
                """).write_parquet(str(file), compression="zstd")
                size = file.stat().st_size
                total_size += size
                print(f"Separate {kind} file: {size:,} bytes")
            print(f"Separate pattern files combined: {total_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=OUTPUT_DIR)
    parser.add_argument("--compare-layouts", action="store_true", help="Measure separate files without retaining them")
    args = parser.parse_args()
    materialize(args.output_dir, args.compare_layouts)
