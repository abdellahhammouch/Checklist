"""Copy a stopped Hub's data to a migrated, empty serverless database."""

import os

from sqlalchemy import create_engine, func, select

from .db import Base, engine


def copy_records(source, destination):
    tables = [
        t for t in Base.metadata.sorted_tables if t.name not in {"grants", "rates"}
    ]
    counts = {}
    with source.connect() as src, destination.begin() as dest:
        if src.dialect.name == "postgresql":
            src.exec_driver_sql(
                "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
            )
        for table in Base.metadata.sorted_tables:
            if dest.scalar(select(func.count()).select_from(table)):
                raise ValueError("Destination must be empty. No records were copied.")
        for table in tables:
            count = 0
            for rows in src.execute(select(table)).mappings().partitions(100):
                dest.execute(table.insert(), [dict(row) for row in rows])
                count += len(rows)
            if count != dest.scalar(select(func.count()).select_from(table)):
                raise ValueError("Row count mismatch. Rolling back.")
            counts[table.name] = count
    return counts


if __name__ == "__main__":
    if os.environ.get("HUB_SERVERLESS") != "1":
        raise SystemExit("Set HUB_SERVERLESS=1 for the destination.")
    source = create_engine(os.environ["HUB_SOURCE_URL"], hide_parameters=True)
    print(copy_records(source, engine))
