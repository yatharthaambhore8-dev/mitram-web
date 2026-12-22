"""row level security

Every request from a caregiver or robot runs as the role `mitram_app`. These policies make PostgreSQL itself
refuse rows of elders the caller is not linked to, and refuse writes by view-only caregivers."""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

ELDER_TABLES = ["robots", "connected_devices", "medications", "medication_schedules", "medication_logs", "alerts", "messages", "activity_records",
                "device_telemetry", "location_updates", "communication_sessions", "emergency_contacts", "audit_log"]
PRIVATE = ["users", "caregivers", "user_preferences", "auth_sessions", "password_resets", "invitations"]


def upgrade():
    op.execute("""
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mitram_app') THEN CREATE ROLE mitram_app NOLOGIN; END IF;
    END $$""")
    op.execute("GRANT mitram_app TO CURRENT_USER")
    op.execute("GRANT USAGE ON SCHEMA public TO mitram_app")
    for fn, extra in (("app_elders", ""), ("app_editable_elders", "AND l.role <> 'viewer'")):
        op.execute(f"""
        CREATE FUNCTION {fn}() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $f$
          SELECT l.elder_id FROM caregiver_elder_links l
           WHERE l.caregiver_id = NULLIF(current_setting('app.user_id', true), '')::uuid AND l.revoked_at IS NULL {extra}
          UNION SELECT NULLIF(current_setting('app.elder_id', true), '')::uuid
        $f$""")
        op.execute(f"REVOKE ALL ON FUNCTION {fn}() FROM PUBLIC")
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn}() TO mitram_app")

    for t in ELDER_TABLES:
        op.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")
        verbs = "SELECT, INSERT" if t == "audit_log" else "SELECT, INSERT, UPDATE, DELETE"  # the audit trail cannot be rewritten
        op.execute(f"GRANT {verbs} ON {t} TO mitram_app")
        op.execute(f"CREATE POLICY {t}_read ON {t} FOR SELECT TO mitram_app USING (elder_id IN (SELECT app_elders()))")
        op.execute(f"CREATE POLICY {t}_add ON {t} FOR INSERT TO mitram_app WITH CHECK (elder_id IN (SELECT app_editable_elders()))")
        if t != "audit_log":
            op.execute(f"CREATE POLICY {t}_edit ON {t} FOR UPDATE TO mitram_app USING (elder_id IN (SELECT app_editable_elders())) WITH CHECK (elder_id IN (SELECT app_editable_elders()))")
            op.execute(f"CREATE POLICY {t}_remove ON {t} FOR DELETE TO mitram_app USING (elder_id IN (SELECT app_editable_elders()))")
    op.execute("GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO mitram_app")

    op.execute("ALTER TABLE elderly_profiles ENABLE ROW LEVEL SECURITY")
    op.execute("GRANT SELECT, UPDATE ON elderly_profiles TO mitram_app")
    op.execute("CREATE POLICY profiles_read ON elderly_profiles FOR SELECT TO mitram_app USING (id IN (SELECT app_elders()))")
    op.execute("CREATE POLICY profiles_edit ON elderly_profiles FOR UPDATE TO mitram_app USING (id IN (SELECT app_editable_elders()))")
    op.execute("ALTER TABLE caregiver_elder_links ENABLE ROW LEVEL SECURITY")
    op.execute("GRANT SELECT ON caregiver_elder_links TO mitram_app")
    op.execute("CREATE POLICY links_read ON caregiver_elder_links FOR SELECT TO mitram_app USING (elder_id IN (SELECT app_elders()))")
    for t in PRIVATE:  # no policy and no grant: only the table owner can read accounts and tokens (also closes Supabase's public REST API)
        op.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")


def downgrade():
    for t in ELDER_TABLES:
        for p in ("read", "add", "edit", "remove"):
            op.execute(f"DROP POLICY IF EXISTS {t}_{p} ON {t}")
    op.execute("DROP POLICY profiles_read ON elderly_profiles")
    op.execute("DROP POLICY profiles_edit ON elderly_profiles")
    op.execute("DROP POLICY links_read ON caregiver_elder_links")
    for t in ELDER_TABLES + PRIVATE + ["elderly_profiles", "caregiver_elder_links"]:
        op.execute(f"ALTER TABLE {t} DISABLE ROW LEVEL SECURITY")
    op.execute("DROP FUNCTION app_elders()")
    op.execute("DROP FUNCTION app_editable_elders()")
    op.execute("REVOKE ALL ON ALL TABLES IN SCHEMA public FROM mitram_app")
