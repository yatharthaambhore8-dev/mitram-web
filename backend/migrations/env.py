import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))  # works for folders with spaces too
from alembic import context

from app import models  # noqa: E402,F401
from app.db import Base, engine  # noqa: E402

with engine.connect() as conn:
    context.configure(connection=conn, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
