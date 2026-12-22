"""Two kinds of session:
  system_session()  table owner, used for sign-in, pairing and the scheduler
  scoped sessions   run as the restricted role `mitram_app`, so PostgreSQL row-level security
                    also blocks any elder the caller is not linked to, even if a route forgets to check."""
from contextlib import contextmanager

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

engine = create_engine(settings.sqlalchemy_url, pool_pre_ping=True, connect_args={"prepare_threshold": None})
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


@event.listens_for(Session, "after_begin")
def _apply_scope(session, _tx, conn):
    scope = session.info.get("scope")
    if scope:
        conn.execute(text("SET LOCAL ROLE mitram_app"))
        conn.execute(text("SELECT set_config('app.user_id', :u, true), set_config('app.elder_id', :e, true)"),
                     {"u": str(scope.get("user_id") or ""), "e": str(scope.get("elder_id") or "")})


@contextmanager
def system_session():
    with SessionLocal() as s:
        yield s


def scoped_session(user_id=None, elder_id=None) -> Session:
    return SessionLocal(info={"scope": {"user_id": user_id, "elder_id": elder_id}})
