#!/usr/bin/env python3
"""Materialize classroom utilization from the versioned scheduling inputs."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
DEFAULT_OUTPUT = HERE.parent / "analytical"
OUTPUTS = {
    "classroom_reservations": (
        "term_code, scheduled_meeting_date, meeting_room, meeting_start_minute, "
        "meeting_end_minute, location_name, location_code"
    ),
    "classroom_term_utilization": "term_code, meeting_room",
    "classroom_hourly_utilization": "term_code, meeting_room, weekday, hour_index",
}


def materialize(output_dir: Path) -> None:
    start = perf_counter()
    output_dir.mkdir(parents=True, exist_ok=True)
    with duckdb.connect(config={"threads": 4}) as db, TemporaryDirectory(dir=output_dir) as scratch:
        db.read_parquet(str(DATA / "scheduling_data.parquet")).create_view("scheduling_input")
        db.read_parquet(str(DATA / "building_reference.parquet")).create_view("building_input")
        db.execute((HERE / "classroom_utilization.sql").read_text(encoding="utf-8"))

        (duplicate_ids,) = db.execute("""
            SELECT count(*) - count(DISTINCT classroom_term_identifier)
            FROM classroom_term_utilization
        """).fetchall()[0]
        if duplicate_ids:
            raise ValueError(f"Found {duplicate_ids} duplicate classroom-term identifiers")

        staged = []
        for table, ordering in OUTPUTS.items():
            filename = f"{table}.parquet"
            file = Path(scratch) / filename
            db.sql(f"SELECT * FROM {table} ORDER BY {ordering}").write_parquet(
                str(file), compression="zstd"
            )
            (rows,) = db.execute(f"SELECT count(*) FROM {table}").fetchall()[0]
            columns = len(db.table(table).columns)
            staged.append((file, rows, columns))

        for file, rows, columns in staged:
            target = output_dir / file.name
            file.replace(target)
            print(f"{target.name}: {rows:,} rows × {columns} columns, {target.stat().st_size:,} bytes")

    print(f"Preprocessing wall time: {perf_counter() - start:.2f} s")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    materialize(parser.parse_args().output_dir)
