-- ============================================================================
-- Monocle OS · Studio — the stage machine editor
--
-- The tables are those of 14-dynamic-workflow.html, column for column, in a
-- `studio` schema so this prototype can live beside database/schema.sql
-- without colliding with it. In the real platform these ARE the platform's
-- tables — stages, statuses and status_transitions already exist there, and
-- this is what they grow into.
--
-- Two invariants are enforced here rather than in the application, because an
-- editor that can break them will:
--
--   1. A published version is a sealed unit. Composite foreign keys make a
--      cross-version reference unstorable — a status cannot belong to a stage
--      from another version, and a transition cannot join two statuses that
--      are not both in its own version.
--
--   2. A published version is read-only. A trigger refuses every write to the
--      machine once the version leaves `draft`.
--
-- Neither is a check the studio performs. They are things the database will
-- not do.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS studio;

-- ── roles ───────────────────────────────────────────────────────────────────
-- Enough of the role table for `owner_role_id` to mean something. The full
-- RBAC area is M4; this is the part M2 needs.
CREATE TABLE IF NOT EXISTS studio.roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text UNIQUE NOT NULL,
  name        text NOT NULL,
  blurb       text,
  ordinal     integer NOT NULL DEFAULT 0
);

-- ── the version spine ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS studio.workflow_definitions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text UNIQUE NOT NULL,
  name        text NOT NULL,
  description text,
  is_default  boolean NOT NULL DEFAULT false,
  active      boolean NOT NULL DEFAULT true,
  source_note text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (key ~ '^[a-z0-9_]+$')
);

-- Exactly one fallback, enforced rather than remembered.
CREATE UNIQUE INDEX IF NOT EXISTS one_default_workflow
  ON studio.workflow_definitions ((true)) WHERE is_default;

CREATE TABLE IF NOT EXISTS studio.workflow_versions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_definition_id uuid NOT NULL REFERENCES studio.workflow_definitions(id) ON DELETE CASCADE,
  version                integer NOT NULL,
  status                 text NOT NULL DEFAULT 'draft',
  label                  text,
  cloned_from_version_id uuid REFERENCES studio.workflow_versions(id),
  content_hash           text,
  last_validation_id     uuid,          -- FK added after version_validations exists
  validated_at           timestamptz,
  published_at           timestamptz,
  published_by           text,
  effective_from         timestamptz,
  retired_at             timestamptz,
  retire_reason          text,
  created_by             text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workflow_definition_id, version),
  -- The composite key every child table points at, so a child can never
  -- belong to one version while claiming another.
  UNIQUE (id, workflow_definition_id),
  CHECK (status IN ('draft','validating','published','retired')),
  -- Publishing without a passing validation is not a policy, it is impossible.
  CHECK (status <> 'published' OR (published_at IS NOT NULL AND last_validation_id IS NOT NULL)),
  CHECK (status <> 'retired'   OR retired_at IS NOT NULL)
);

-- One published version per definition at a time.
CREATE UNIQUE INDEX IF NOT EXISTS one_published_version
  ON studio.workflow_versions (workflow_definition_id) WHERE status = 'published';

-- ── the stage machine ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS studio.stages (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  key                 text NOT NULL,
  name                text NOT NULL,
  short_name          text,
  ordinal             integer NOT NULL,
  owner_role_id       uuid REFERENCES studio.roles(id),
  parent_stage_id     uuid REFERENCES studio.stages(id),
  is_pipeline_visible boolean NOT NULL DEFAULT true,
  source_note         text,
  UNIQUE (workflow_version_id, key),
  -- Deferrable so a reorder is one transaction rather than a shuffle.
  UNIQUE (workflow_version_id, ordinal) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (id, workflow_version_id),
  CHECK (parent_stage_id IS NULL OR parent_stage_id <> id),
  CHECK (key ~ '^[a-z0-9_]+$')
);

CREATE TABLE IF NOT EXISTS studio.statuses (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  stage_id            uuid NOT NULL,
  key                 text NOT NULL,
  name                text NOT NULL,
  ordinal             integer NOT NULL,
  is_entry            boolean NOT NULL DEFAULT false,
  is_terminal         boolean NOT NULL DEFAULT false,
  is_repeatable       boolean NOT NULL DEFAULT false,
  owner_role_id       uuid REFERENCES studio.roles(id),
  source_note         text,
  UNIQUE (workflow_version_id, key),
  UNIQUE (stage_id, ordinal) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (id, workflow_version_id),
  -- The invariant: this status's stage is in this status's version.
  FOREIGN KEY (stage_id, workflow_version_id)
    REFERENCES studio.stages (id, workflow_version_id) ON DELETE CASCADE,
  CHECK (NOT (is_terminal AND is_entry)),
  CHECK (NOT (is_terminal AND is_repeatable)),
  CHECK (key ~ '^[a-z0-9_.]+$')
);

-- Exactly one entry status per stage.
CREATE UNIQUE INDEX IF NOT EXISTS one_entry_status_per_stage
  ON studio.statuses (stage_id) WHERE is_entry;

CREATE TABLE IF NOT EXISTS studio.status_transitions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  key                 text NOT NULL,
  from_status_id      uuid,                       -- NULL means loan creation
  to_status_id        uuid NOT NULL,
  label               text NOT NULL,
  verb                text,
  trigger_kind        text NOT NULL DEFAULT 'manual',
  trigger_ref         text,
  is_loop_back        boolean NOT NULL DEFAULT false,
  allows_override     boolean NOT NULL DEFAULT false,
  gate_note           text,                       -- the condition, in words, until M5 makes it a row
  refusal_message     text,
  ordinal             integer NOT NULL DEFAULT 0,
  active              boolean NOT NULL DEFAULT true,
  source_note         text,
  UNIQUE (workflow_version_id, key),
  -- The composite key workflow_effects points at.
  UNIQUE (id, workflow_version_id),
  -- Both ends of the move are in this move's version.
  FOREIGN KEY (from_status_id, workflow_version_id)
    REFERENCES studio.statuses (id, workflow_version_id) ON DELETE CASCADE,
  FOREIGN KEY (to_status_id, workflow_version_id)
    REFERENCES studio.statuses (id, workflow_version_id) ON DELETE CASCADE,
  CHECK (trigger_kind IN ('manual','email_sent','reply_recorded','system','webhook','schedule','portal')),
  CHECK (from_status_id IS NULL OR from_status_id <> to_status_id)
);

-- ── overlays — states across the process rather than inside it ──────────────
CREATE TABLE IF NOT EXISTS studio.workflow_overlay_states (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id      uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  key                      text NOT NULL,
  name                     text NOT NULL,
  pipeline_position        text NOT NULL DEFAULT 'rightmost',
  blocks_transitions       boolean NOT NULL DEFAULT false,
  requires_reason_to_set   boolean NOT NULL DEFAULT true,
  requires_reason_to_clear boolean NOT NULL DEFAULT false,
  set_by_note              text,
  clear_by_note            text,
  ordinal                  integer NOT NULL DEFAULT 0,
  active                   boolean NOT NULL DEFAULT true,
  source_note              text,
  UNIQUE (workflow_version_id, key),
  CHECK (pipeline_position IN ('leftmost','rightmost','inline','hidden'))
);

-- ── effects — what the platform does by itself ──────────────────────────────
CREATE TABLE IF NOT EXISTS studio.workflow_effects (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  anchor_kind         text NOT NULL,
  transition_id       uuid,
  stage_id            uuid,
  ordinal             integer NOT NULL DEFAULT 1,
  effect_kind         text NOT NULL,
  target_key          text,
  params              jsonb NOT NULL DEFAULT '{}'::jsonb,
  applies_when_note   text,
  run_mode            text NOT NULL DEFAULT 'outbox',
  is_required         boolean NOT NULL DEFAULT false,
  active              boolean NOT NULL DEFAULT true,
  source_note         text,
  FOREIGN KEY (transition_id, workflow_version_id)
    REFERENCES studio.status_transitions (id, workflow_version_id) ON DELETE CASCADE,
  FOREIGN KEY (stage_id, workflow_version_id)
    REFERENCES studio.stages (id, workflow_version_id) ON DELETE CASCADE,
  CHECK (anchor_kind IN ('transition','stage_entry','stage_exit')),
  CHECK (run_mode IN ('in_transaction','outbox')),
  CHECK (effect_kind IN ('send_email','generate_document','order_vendor','open_review','set_field','assign_seat','start_schedule','open_branch')),
  -- The anchor named is the anchor filled.
  CHECK ((anchor_kind = 'transition') = (transition_id IS NOT NULL)),
  CHECK ((anchor_kind IN ('stage_entry','stage_exit')) = (stage_id IS NOT NULL))
);

-- ── validation ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS studio.version_validations (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  trigger             text NOT NULL DEFAULT 'manual',
  result              text NOT NULL,
  error_count         integer NOT NULL DEFAULT 0,
  warning_count       integer NOT NULL DEFAULT 0,
  ran_at              timestamptz NOT NULL DEFAULT now(),
  ran_by              text,
  duration_ms         integer,
  CHECK (result IN ('pass','pass_with_warnings','fail')),
  CHECK (trigger IN ('manual','pre_publish','on_save'))
);

CREATE TABLE IF NOT EXISTS studio.version_validation_findings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  validation_id uuid NOT NULL REFERENCES studio.version_validations(id) ON DELETE CASCADE,
  severity      text NOT NULL,
  code          text NOT NULL,
  entity_type   text,
  entity_id     uuid,
  entity_key    text,
  path          text,
  message       text NOT NULL,
  waived        boolean NOT NULL DEFAULT false,
  waiver_reason text,
  waived_at     timestamptz,
  CHECK (severity IN ('error','warning')),
  -- A waiver without a reason is not a waiver.
  CHECK (NOT waived OR waiver_reason IS NOT NULL),
  -- Errors block the publish and cannot be waived away.
  CHECK (NOT (waived AND severity = 'error'))
);

ALTER TABLE studio.workflow_versions
  DROP CONSTRAINT IF EXISTS workflow_versions_last_validation_fk;
ALTER TABLE studio.workflow_versions
  ADD CONSTRAINT workflow_versions_last_validation_fk
  FOREIGN KEY (last_validation_id) REFERENCES studio.version_validations(id) ON DELETE SET NULL;

-- ── the published snapshot ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS studio.config_snapshots (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_version_id uuid UNIQUE NOT NULL REFERENCES studio.workflow_versions(id) ON DELETE CASCADE,
  content             jsonb NOT NULL,
  content_hash        text NOT NULL,
  row_counts          jsonb NOT NULL DEFAULT '{}'::jsonb,
  byte_size           integer NOT NULL,
  built_at            timestamptz NOT NULL DEFAULT now(),
  built_by            text
);

-- ── the studio's own screens, so access to each is an ordinary grant ────────
CREATE TABLE IF NOT EXISTS studio.admin_surfaces (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key                     text UNIQUE NOT NULL,
  name                    text NOT NULL,
  description             text,
  capability              text NOT NULL,
  requires_version_status text[] NOT NULL DEFAULT '{}',
  ordinal                 integer NOT NULL DEFAULT 0,
  active                  boolean NOT NULL DEFAULT true,
  CHECK (capability IN ('read','edit','publish','migrate'))
);

-- ── a published version is read-only ────────────────────────────────────────
-- The studio disables its own controls too, but that is a courtesy. This is
-- the guarantee: once a version leaves draft, the database stops accepting
-- changes to its machine.
CREATE OR REPLACE FUNCTION studio.assert_draft() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_id     uuid;
  v_status text;
BEGIN
  v_id := CASE WHEN TG_OP = 'DELETE'
               THEN (to_jsonb(OLD) ->> 'workflow_version_id')::uuid
               ELSE (to_jsonb(NEW) ->> 'workflow_version_id')::uuid END;

  SELECT status INTO v_status FROM studio.workflow_versions WHERE id = v_id;

  IF v_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION
      'This version is %, not a draft. Published configuration is sealed — clone it to a new draft to make changes.',
      coalesce(v_status, 'missing')
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stages','statuses','status_transitions','workflow_overlay_states','workflow_effects']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON studio.%I', 'trg_draft_only_' || t, t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE INSERT OR UPDATE OR DELETE ON studio.%I
       FOR EACH ROW EXECUTE FUNCTION studio.assert_draft()',
      'trg_draft_only_' || t, t);
  END LOOP;
END $$;
