/* GENERATED — do not edit.
   The 101 tables, their columns, and their constraints parsed into a form the kernel enforces.
   Source: 14-dynamic-workflow.html · regenerate with `bun run extract`. */

import type { Catalogue } from './types.ts';

export const catalogue: Catalogue = {
 "areas": [
  {
   "key": "workflow",
   "title": "Workflow — the process itself",
   "blurb": "Which stages exist, in what order, which moves are legal, and what has to be true first. A workflow definition is versioned; a loan pins the version it started on, so publishing a change never moves a loan already in flight. The selector decides which definition a loan runs, from its permutations.",
   "tables": [
    "workflow_definitions",
    "workflow_versions",
    "workflow_selectors",
    "workflow_selector_terms",
    "stages",
    "statuses",
    "status_transitions",
    "workflow_effects",
    "workflow_branches",
    "workflow_overlay_states"
   ]
  },
  {
   "key": "forms",
   "title": "Forms — every tab, group and field",
   "blurb": "The nine tabs, the groups inside them, and roughly 190 fields with their types, value lists, validation and provenance. Phase gating lives on the group, not the field, because D-027 settles that a half-populated group reads as broken. Computed fields hold their formula as data, never a stored value.",
   "tables": [
    "tabs",
    "field_groups",
    "field_definitions",
    "option_sets",
    "option_values",
    "field_validations",
    "computed_fields",
    "computed_field_inputs",
    "custom_field_values",
    "column_sets",
    "column_set_columns"
   ]
  },
  {
   "key": "rbac",
   "title": "Access — the permission matrix as rows",
   "blurb": "The centre of this document. One grant table answers “field X, in group G, at stage S, in workflow W, for role R → hidden, read, edit or required”, and the same table answers the action question. Row scopes compile to a WHERE clause so “own loans” and “queue only” filter the list rather than being checked after it.",
   "tables": [
    "roles",
    "role_parents",
    "permission_resources",
    "permission_actions",
    "permission_grants",
    "user_roles",
    "delegations",
    "portal_links",
    "loan_policy_attributes",
    "requirement_policy_attributes",
    "effective_permissions",
    "permission_grant_revisions",
    "permission_decisions",
    "permission_policy_tests"
   ]
  },
  {
   "key": "rules",
   "title": "Rules — one condition language",
   "blurb": "Gates, field visibility, permission scope, Needs List rules, email triggers and report filters all point at the same condition tree, so there is one language to learn and one place to test. Every condition carries the message it shows when it fails, in the client’s own words.",
   "tables": [
    "condition_variables",
    "conditions",
    "condition_nodes",
    "condition_messages",
    "condition_variable_refs",
    "gate_definitions",
    "override_policies",
    "rule_sets",
    "gate_overrides",
    "rule_simulations"
   ]
  },
  {
   "key": "needs",
   "title": "Needs List — permutations into documents",
   "blurb": "The permutation dimensions as rows rather than columns, the document catalogue, and the rules that turn one into the other. Every generated item records which rule produced it, so the list can say why each line is on it — and regeneration diffs rather than rebuilds, so nothing already uploaded disappears.",
   "tables": [
    "permutation_dimensions",
    "permutation_values",
    "loan_permutations",
    "requirement_lists",
    "requirement_types",
    "needs_rules",
    "requirement_list_actions",
    "loan_requirements",
    "loan_requirement_reasons",
    "requirement_generation_runs",
    "requirement_generation_diffs",
    "requirement_carry_overs"
   ]
  },
  {
   "key": "documents",
   "title": "Documents — layers, labels and generated artifacts",
   "blurb": "The review layers as a configurable state machine, so the second internal review the reconciliation proposes is a row rather than a rewrite. Two vocabularies over one state: the client reads Outstanding and Under Review; staff read Received, Approved, Rejected and Need Additional.",
   "tables": [
    "review_layers",
    "review_layer_outcomes",
    "requirement_type_layers",
    "resubmission_routes",
    "document_state_labels",
    "package_definitions",
    "document_templates",
    "document_template_versions",
    "template_sections",
    "merge_variables",
    "signature_routes",
    "export_mappings",
    "export_mapping_fields",
    "loan_requirement_layer_states",
    "document_signatures",
    "document_generation_attempts"
   ]
  },
  {
   "key": "comms",
   "title": "Communications — templates, recipients, triggers",
   "blurb": "Every template versioned, with recipients resolved at send time from the loan’s own guarantors, contacts and staff rather than typed. Triggers and schedules are rows — and none of them is an SLA, because the record is explicit that there are none.",
   "tables": [
    "email_templates",
    "email_template_versions",
    "recipient_selectors",
    "template_recipient_rules",
    "template_sender_rules",
    "template_merge_refs",
    "template_attachment_rules",
    "template_outcomes",
    "template_effects",
    "trigger_definitions",
    "schedule_definitions",
    "notification_rules",
    "template_validations"
   ]
  },
  {
   "key": "publish",
   "title": "Publishing — making change safe",
   "blurb": "Draft, validate, publish, retire. Nothing publishes that does not pass validation: an unreachable stage, a condition naming a deleted field, an orphan grant. Migration of in-flight loans is opt-in and reports what it cannot map.",
   "tables": [
    "version_validations",
    "version_validation_findings",
    "version_migrations",
    "version_migration_map",
    "version_migration_loans",
    "config_snapshots",
    "admin_surfaces",
    "version_simulations"
   ]
  },
  {
   "key": "instance",
   "title": "The loan — the runtime side",
   "blurb": "What the process writes as loans move. Every row points at the configuration version it was written under, which is what lets the configuration change without rewriting history.",
   "tables": [
    "loan_workflow_bindings",
    "loan_stage_instances",
    "loan_status_history",
    "loan_gate_evaluations",
    "loan_branches",
    "loan_overlay_states",
    "events"
   ]
  }
 ],
 "tables": [
  {
   "name": "workflow_definitions",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "The named processes a loan can run — one row per workflow, such as the Spreo standard loan, a DSCR refinance through a broker, or a Churchill portfolio refinance.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "Machine name, e.g. spreo_standard, dscr_refi_broker"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — the client's words"
    },
    {
     "name": "description",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "One line a non-technical reviewer can read"
    },
    {
     "name": "is_default",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The fallback when no selector matches. Exactly one row may be true"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired definitions stay forever because loans point at them"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this came from, or 'assumed by us' — rendered on screen until confirmed"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who created it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_definitions_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "workflow_definitions_key_key",
     "sql": "UNIQUE (key)",
     "note": "",
     "enforced": true,
     "columns": [
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "workflow_definitions_key_check",
     "sql": "CHECK (key ~ '^[a-z0-9_]+$')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "regex",
      "col": "key",
      "pattern": "^[a-z0-9_]+$",
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_definitions_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who created it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key='spreo_standard', name='Spreo Standard Loan', is_default=true, description='Dan''s six stages — Pre-Approval, Pre-Processing, Processing, Internal Review, Investor Review, Approved / Closing', source_note='01-the-process.md Part 1'",
   "existing": "",
   "indexes": [
    "created_by"
   ],
   "triggers": []
  },
  {
   "name": "workflow_versions",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "One row per version of the process, from the draft an administrator is editing to the published version loans are running under to the retired one that older loans still resolve against.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which process this is a version of — e.g. \"Spreo RTL\", \"DSCR\", \"Servicing\". Defined in the Workflow domain."
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "1, 2, 3… within that definition. Never reused, never renumbered."
    },
    {
     "name": "status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "draft · validating · published · retired. A draft is editable and invisible to loans; a published version is frozen; a retired one is still readable forever but can no longer be selected for a new…"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What changed, in an administrator's own words — \"Adds Post Funding and Closed; Stage 6 no longer stops at Funded\"."
    },
    {
     "name": "cloned_from_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version this draft was copied from. Editing a published version is impossible; you clone it and edit the clone."
    },
    {
     "name": "content_hash",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "SHA-256 over the resolved snapshot. Two versions with the same hash are the same process, which is how the cache dedupes and how a no-op publish is caught."
    },
    {
     "name": "locked_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Soft edit lock — who currently has this draft open in the studio, so two administrators do not silently overwrite each other."
    },
    {
     "name": "locked_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the lock was taken; a lock older than an hour is ignored."
    },
    {
     "name": "last_validation_id",
     "type": "uuid",
     "key": "fk",
     "ref": "version_validations",
     "note": "The most recent validation run. Publishing requires this to point at a passing run of the current content_hash."
    },
    {
     "name": "validated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When that run happened"
    },
    {
     "name": "published_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this version became the one new loans are created under"
    },
    {
     "name": "published_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who published it"
    },
    {
     "name": "effective_from",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "New loans created at or after this moment bind to this version. Empty means immediately on publish."
    },
    {
     "name": "retired_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it stopped being selectable for new loans. Retirement never affects a loan already bound to it."
    },
    {
     "name": "retired_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who retired it"
    },
    {
     "name": "retire_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — normally \"superseded by version N\""
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who started the draft"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Last edit to the draft; frozen once published"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "workflow_versions_workflow_definition_id_version_key",
     "sql": "UNIQUE (workflow_definition_id, version)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_definition_id",
      "version"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "workflow_versions_status_check",
     "sql": "CHECK (status IN ('draft','validating','published','retired'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "status",
      "values": [
       "draft",
       "validating",
       "published",
       "retired"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "workflow_versions_check",
     "sql": "CHECK (status <> 'published' OR (published_at IS NOT NULL AND published_by IS NOT NULL AND last_validation_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "status"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "published"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "published_at"
         },
         {
          "op": "is_not_null",
          "col": "published_by"
         },
         {
          "op": "is_not_null",
          "col": "last_validation_id"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "workflow_versions_check1",
     "sql": "CHECK (status <> 'retired' OR retired_at IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "status"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "retired"
        }
       },
       {
        "op": "is_not_null",
        "col": "retired_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "workflow_versions_check2",
     "sql": "CHECK (cloned_from_version_id <> id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "cloned_from_version_id"
      },
      "cmp": "<>",
      "right": {
       "e": "col",
       "col": "id"
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_workflow_definition_id_fkey",
     "sql": "FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Which process this is a version of — e.g. \"Spreo RTL\", \"DSCR\", \"Servicing\". Defined in the Workflow domain.",
     "enforced": true,
     "columns": [
      "workflow_definition_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_cloned_from_version_id_fkey",
     "sql": "FOREIGN KEY (cloned_from_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version this draft was copied from. Editing a published version is impossible; you clone it and edit the clone.",
     "enforced": true,
     "columns": [
      "cloned_from_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_locked_by_fkey",
     "sql": "FOREIGN KEY (locked_by) REFERENCES users (id)  [derived from the column]",
     "note": "Soft edit lock — who currently has this draft open in the studio, so two administrators do not silently overwrite each other.",
     "enforced": true,
     "columns": [
      "locked_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_last_validation_id_fkey",
     "sql": "FOREIGN KEY (last_validation_id) REFERENCES version_validations (id)  [derived from the column]",
     "note": "The most recent validation run. Publishing requires this to point at a passing run of the current content_hash.",
     "enforced": true,
     "columns": [
      "last_validation_id"
     ],
     "refTable": "version_validations",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_published_by_fkey",
     "sql": "FOREIGN KEY (published_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who published it",
     "enforced": true,
     "columns": [
      "published_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_retired_by_fkey",
     "sql": "FOREIGN KEY (retired_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who retired it",
     "enforced": true,
     "columns": [
      "retired_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_versions_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who started the draft",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "definition = Spreo RTL (Dan's six stages), version = 3, status = published, label = 'Adds Post Funding and Closed — the specification stopped at Funded; the process does not', cloned_from = version 2, published_at = 2026-09-18 09:12, published_by = Priya (Admin), last_validation_id = run 13 (pass, 1 waived warning). Version 2 moved to retired in the same transaction, retire_reason = 'superseded by version 3', and the forty-one loans bound to it did not…",
   "existing": "",
   "indexes": [
    "workflow_definition_id",
    "cloned_from_version_id",
    "locked_by",
    "last_validation_id",
    "published_by",
    "retired_by",
    "created_by"
   ],
   "triggers": []
  },
  {
   "name": "workflow_selectors",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "A rule that says which workflow a loan runs, read from the loan's own Permutations — the most specific matching rule wins, and there is always a fallback.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "The workflow this rule selects"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Plain English — 'Churchill portfolio refinance'"
    },
    {
     "name": "priority",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Hand-set band, tried highest first, before specificity"
    },
    {
     "name": "specificity",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Sum of the term weights below — maintained by trigger, never typed"
    },
    {
     "name": "effective_from",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Not used before this date — empty means always"
    },
    {
     "name": "effective_to",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Not used after this date — empty means forever"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switch a rule off without deleting it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who asked for this routing, or that we assumed it"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who created it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_selectors_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "workflow_selectors_check",
     "sql": "CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "effective_to"
       },
       {
        "op": "is_null",
        "col": "effective_from"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "effective_to"
        },
        "cmp": ">=",
        "right": {
         "e": "col",
         "col": "effective_from"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "workflow_selectors_priority_check",
     "sql": "CHECK (priority BETWEEN 0 AND 1000)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "and",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "priority"
        },
        "cmp": ">=",
        "right": {
         "e": "lit",
         "value": 0
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "priority"
        },
        "cmp": "<=",
        "right": {
         "e": "lit",
         "value": 1000
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "workflow_selectors_specificity_check",
     "sql": "CHECK (specificity >= 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "specificity"
      },
      "cmp": ">=",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_selectors_workflow_definition_id_fkey",
     "sql": "FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "The workflow this rule selects",
     "enforced": true,
     "columns": [
      "workflow_definition_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_selectors_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who created it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "name='Churchill portfolio refinance', workflow_definition_id → churchill_portfolio_refi, priority=100, specificity=3 (three terms below). It beats 'Any refinance' (specificity 1) and 'Any loan' (specificity 0) on the same loan.",
   "existing": "",
   "indexes": [
    "workflow_definition_id",
    "created_by"
   ],
   "triggers": []
  },
  {
   "name": "workflow_selector_terms",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "One line of a selector's test — a single Permutation axis, an operator and the values it must match; all the lines of one selector must be true together.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_selectors",
     "note": "The selector this line belongs to"
    },
    {
     "name": "axis_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "channel · transaction_type · property_type · loan_type · capital_source · guarantor_count, or an add-on flag such as mid_construction, global_required, adding_sf"
    },
    {
     "name": "permutation_axis_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "The axis as a row, once the Permutations domain is built — empty until then"
    },
    {
     "name": "operator",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "eq · in · not_in · is_true · is_false · gt · gte · lt · lte"
    },
    {
     "name": "values",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "The values tested against — empty for is_true and is_false"
    },
    {
     "name": "weight",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How much this line adds to the selector's specificity — 1 unless a reviewer says otherwise"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_selector_terms_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "workflow_selector_terms_workflow_selector_id_axis_key_operator_key",
     "sql": "UNIQUE (workflow_selector_id, axis_key, operator)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_selector_id",
      "axis_key",
      "operator"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "workflow_selector_terms_operator_check",
     "sql": "CHECK (operator IN ('eq','in','not_in','is_true','is_false','gt','gte','lt','lte'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "operator",
      "values": [
       "eq",
       "in",
       "not_in",
       "is_true",
       "is_false",
       "gt",
       "gte",
       "lt",
       "lte"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "workflow_selector_terms_check",
     "sql": "CHECK (operator IN ('is_true','is_false') OR coalesce(array_length(values,1),0) >= 1)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "in",
        "col": "operator",
        "values": [
         "is_true",
         "is_false"
        ],
        "negated": false
       },
       {
        "op": "compare",
        "left": {
         "e": "call",
         "fn": "coalesce",
         "args": [
          {
           "e": "call",
           "fn": "array_length",
           "args": [
            {
             "e": "col",
             "col": "values"
            },
            {
             "e": "lit",
             "value": 1
            }
           ]
          },
          {
           "e": "lit",
           "value": 0
          }
         ]
        },
        "cmp": ">=",
        "right": {
         "e": "lit",
         "value": 1
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "workflow_selector_terms_weight_check",
     "sql": "CHECK (weight >= 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "weight"
      },
      "cmp": ">=",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_selector_terms_workflow_selector_id_fkey",
     "sql": "FOREIGN KEY (workflow_selector_id) REFERENCES workflow_selectors (id)  [derived from the column]",
     "note": "The selector this line belongs to",
     "enforced": true,
     "columns": [
      "workflow_selector_id"
     ],
     "refTable": "workflow_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_selector_terms_permutation_axis_id_fkey",
     "sql": "FOREIGN KEY (permutation_axis_id) REFERENCES permutation_dimensions (id)  [derived from the column]",
     "note": "The axis as a row, once the Permutations domain is built — empty until then",
     "enforced": true,
     "columns": [
      "permutation_axis_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "The three lines of the Churchill selector: (capital_source, eq, {churchill}, weight 1); (transaction_type, in, {cash_out_refi,no_cash_out_refi}, weight 1); (portfolio_refinance, is_true, {}, weight 1). Specificity 3.",
   "existing": "",
   "indexes": [
    "workflow_selector_id",
    "permutation_axis_id"
   ],
   "triggers": []
  },
  {
   "name": "stages",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "The stages of one workflow version, in order, each owned by a role — Pre-Approval owned by Credit through Approved / Closing owned by Closing.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW — which version this stage belongs to. The whole reason two workflows can coexist"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — now unique per version, not globally"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Display name — Dan's words"
    },
    {
     "name": "short_name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — the label on the JourneyBar when the full name will not fit"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order across the top of every loan"
    },
    {
     "name": "owner_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Which role owns the stage"
    },
    {
     "name": "parent_stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "NEW — a substage's parent, for Jon's Underwriting → Internal Underwrite · Setpoint Review · Investor UW Review (open question 5)"
    },
    {
     "name": "is_pipeline_visible",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — shown on Pulse and the JourneyBar, or tracked silently"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — where this stage came from"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "stages_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "stages_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key) — REPLACES the existing global UNIQUE (key)",
     "note": "REPLACES the existing global UNIQUE (key)",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "stages_workflow_version_id_ordinal_key",
     "sql": "UNIQUE (workflow_version_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "stages_check",
     "sql": "CHECK (parent_stage_id IS NULL OR parent_stage_id <> id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "parent_stage_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "parent_stage_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "id"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "stages_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW — which version this stage belongs to. The whole reason two workflows can coexist",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "stages_owner_role_id_fkey",
     "sql": "FOREIGN KEY (owner_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Which role owns the stage",
     "enforced": true,
     "columns": [
      "owner_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "stages_parent_stage_id_fkey",
     "sql": "FOREIGN KEY (parent_stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "NEW — a substage's parent, for Jon's Underwriting → Internal Underwrite · Setpoint Review · Investor UW Review (open question 5)",
     "enforced": true,
     "columns": [
      "parent_stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Spreo Standard v2: (Pre-Approval, ordinal 1, owner Credit), (Pre-Processing, 2, Client Management), (Processing, 3, Client Management), (Internal Review, 4, Management), (Investor Review, 5, Client Management), (Approved / Closing, 6, Closing). Jon's competing list lives as a second definition whose stage 4 is 'Underwriting' with three child rows under parent_stage_id — so both readings exist as data and Dan picks by choosing a definition, not by a code…",
   "existing": "stages",
   "indexes": [
    "workflow_version_id",
    "owner_role_id",
    "parent_stage_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "statuses",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "Every status inside every stage of one version, in order, with which one a loan lands on when it enters the stage, which one ends the loan, and which ones a loan may come back round to.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW — which version this status belongs to"
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Which stage it belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — unique per version. 'In Review' exists in two stages, so the keys are internal_in_review and investor_in_review"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Display name — Dan's words"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order within the stage"
    },
    {
     "name": "is_entry",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — the status a loan lands on when it enters this stage. Exactly one per stage"
    },
    {
     "name": "is_terminal",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The loan ends here — Not Pre-Approved"
    },
    {
     "name": "is_repeatable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — a loan may return here, as In Review does after Items Requested"
    },
    {
     "name": "owner_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "NEW — overrides the stage owner for this status only; empty means the stage owner"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — where this status came from"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "statuses_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "statuses_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key) — REPLACES the existing global UNIQUE (key)",
     "note": "REPLACES the existing global UNIQUE (key)",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "statuses_stage_id_ordinal_key",
     "sql": "UNIQUE (stage_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "stage_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "statuses_check",
     "sql": "CHECK (NOT (is_terminal AND is_entry))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "not",
      "term": {
       "op": "and",
       "terms": [
        {
         "op": "bool_col",
         "col": "is_terminal",
         "negated": false
        },
        {
         "op": "bool_col",
         "col": "is_entry",
         "negated": false
        }
       ]
      }
     }
    },
    {
     "kind": "check",
     "name": "statuses_check1",
     "sql": "CHECK (NOT (is_terminal AND is_repeatable))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "not",
      "term": {
       "op": "and",
       "terms": [
        {
         "op": "bool_col",
         "col": "is_terminal",
         "negated": false
        },
        {
         "op": "bool_col",
         "col": "is_repeatable",
         "negated": false
        }
       ]
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "statuses_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW — which version this status belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "statuses_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Which stage it belongs to",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "statuses_owner_role_id_fkey",
     "sql": "FOREIGN KEY (owner_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "NEW — overrides the stage owner for this status only; empty means the stage owner",
     "enforced": true,
     "columns": [
      "owner_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Pre-Approval of Spreo Standard v2: credit_review (is_entry), pre_pre_approval_requested, internal_approved, investor_approval_requested, pre_approved, not_pre_approved (is_terminal), loi_issued, loi_signed. Internal Review: internal_in_review (is_entry, is_repeatable), internal_items_requested (is_repeatable), internal_approved_outcome. Pre-Processing has exactly one status, pre_processing, which is both entry and the whole stage — proof that status count…",
   "existing": "statuses",
   "indexes": [
    "workflow_version_id",
    "stage_id",
    "owner_role_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "status_transitions",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "Every legal move from one status to another in one version — what the move is called on the button, what normally causes it, and whether a manager may push it through when a condition is unmet.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW — which version this move belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — machine name, unique per version. Lets two different routes exist between the same pair"
    },
    {
     "name": "from_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "From. Empty means loan creation — the move that gives a new loan its first status"
    },
    {
     "name": "to_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "To"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the move is called on screen"
    },
    {
     "name": "verb",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — the real verb when this move is promoted to a button, per D-044: 'Send back to CM', not 'Advance'"
    },
    {
     "name": "trigger_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "manual · email_sent · reply_recorded · system · webhook · schedule · portal"
    },
    {
     "name": "trigger_ref",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — what specifically: the template key for email_sent, the recorded outcome value for reply_recorded, the provider for webhook"
    },
    {
     "name": "is_loop_back",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — this move returns the loan to a status it has already held; firing it starts a new cycle"
    },
    {
     "name": "allows_override",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A manager may pass the gates with a recorded reason"
    },
    {
     "name": "refusal_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — the sentence shown when the move itself is not allowed, before any gate is even read"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "NEW — order in the quick-actions menu for this status"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — switch a route off without deleting it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — where this move came from"
    },
    {
     "name": "gate",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table status_transitions",
     "inherited": true
    },
    {
     "name": "override_role_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table status_transitions",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "status_transitions_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "status_transitions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key) — REPLACES the existing UNIQUE (from_status_id, to_status_id), which forbade two labelled routes between the same pair",
     "note": "REPLACES the existing UNIQUE (from_status_id, to_status_id), which forbade two labelled routes between the same pair",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "status_transitions_trigger_kind_check",
     "sql": "CHECK (trigger_kind IN ('manual','email_sent','reply_recorded','system','webhook','schedule','portal'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "trigger_kind",
      "values": [
       "manual",
       "email_sent",
       "reply_recorded",
       "system",
       "webhook",
       "schedule",
       "portal"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "status_transitions_check",
     "sql": "CHECK (from_status_id IS NULL OR from_status_id <> to_status_id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "from_status_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "from_status_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "to_status_id"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "status_transitions_check1",
     "sql": "CHECK (from_status_id IS NULL OR trigger_kind <> 'system' OR trigger_ref IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "from_status_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "trigger_kind"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "system"
        }
       },
       {
        "op": "is_not_null",
        "col": "trigger_ref"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "status_transitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW — which version this move belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "status_transitions_from_status_id_fkey",
     "sql": "FOREIGN KEY (from_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "From. Empty means loan creation — the move that gives a new loan its first status",
     "enforced": true,
     "columns": [
      "from_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "status_transitions_to_status_id_fkey",
     "sql": "FOREIGN KEY (to_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "To",
     "enforced": true,
     "columns": [
      "to_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Three rows that make the Internal Review loop work: key='internal.send_back' (internal_in_review → internal_items_requested, label 'Send back to CM', verb 'Send back', manual); key='internal.return' (internal_items_requested → internal_in_review, is_loop_back=true, label 'Return to review'); key='internal.approve' (internal_in_review → internal_approved_outcome, manual). Plus key='processing.enter' (pre_processing → processing, label 'Advance to…",
   "existing": "status_transitions",
   "indexes": [
    "workflow_version_id",
    "from_status_id",
    "to_status_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "workflow_effects",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "What the platform does by itself when a move fires, a stage is entered or left, or a side-track opens or closes — generate a document, send an email, order a vendor, open a review, set a field.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which version this effect belongs to"
    },
    {
     "name": "anchor_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "transition · stage_entry · stage_exit · branch_open · branch_close"
    },
    {
     "name": "transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The move that fires it"
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The stage whose entry or exit fires it"
    },
    {
     "name": "branch_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_branches",
     "note": "The side-track whose opening or closing fires it"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order effects run in — One Send's four effects are ordinals 1 to 4"
    },
    {
     "name": "effect_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "send_email · generate_document · order_vendor · open_review · set_field · open_branch · close_branch · regenerate_needs_list · release_needs_list · start_schedule · stop_schedule · assign_seat ·…"
    },
    {
     "name": "target_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which one — the template key, the document kind, the vendor kind, the field name"
    },
    {
     "name": "target_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Or the row itself, where the target is a row — an email_templates id"
    },
    {
     "name": "params",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The rest — the value to set, the seat to assign, the cadence to start"
    },
    {
     "name": "applies_when_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Only fire on loans where this is true — the Construction Order only on Light Reno, Heavy Reno, GUC or a mid-construction refinance"
    },
    {
     "name": "run_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "in_transaction · outbox. Outbox effects become integration_outbox rows written in the same transaction and sent by the worker"
    },
    {
     "name": "is_required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "If this effect cannot be prepared, the whole move is refused rather than half-done"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switch an effect off without deleting it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this effect came from"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_effects_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "workflow_effects_run_mode_check",
     "sql": "CHECK (run_mode IN ('in_transaction','outbox'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "run_mode",
      "values": [
       "in_transaction",
       "outbox"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "workflow_effects_check",
     "sql": "CHECK (effect_kind IN ('send_email','generate_document','order_vendor','open_review','set_field','open_branch','close_branch','regenerate_needs_list','release_needs_list','start_schedule','s…",
     "note": "",
     "enforced": false,
     "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
    },
    {
     "kind": "check",
     "name": "workflow_effects_check1",
     "sql": "CHECK ((anchor_kind = 'transition' AND transition_id IS NOT NULL AND stage_id IS NULL AND branch_id IS NULL) OR (anchor_kind IN ('stage_entry','stage_exit') AND stage_id IS NOT NULL AND…",
     "note": "",
     "enforced": false,
     "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
    },
    {
     "kind": "unique",
     "name": "workflow_effects_transition_id_stage_id_branch_id_anchor_kind_ordinal_key",
     "sql": "UNIQUE NULLS NOT DISTINCT (transition_id, stage_id, branch_id, anchor_kind, ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "transition_id",
      "stage_id",
      "branch_id",
      "anchor_kind",
      "ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "foreign_key",
     "name": "workflow_effects_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which version this effect belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_effects_transition_id_fkey",
     "sql": "FOREIGN KEY (transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The move that fires it",
     "enforced": true,
     "columns": [
      "transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_effects_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The stage whose entry or exit fires it",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_effects_branch_id_fkey",
     "sql": "FOREIGN KEY (branch_id) REFERENCES workflow_branches (id)  [derived from the column]",
     "note": "The side-track whose opening or closing fires it",
     "enforced": true,
     "columns": [
      "branch_id"
     ],
     "refTable": "workflow_branches",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_effects_applies_when_rule_id_fkey",
     "sql": "FOREIGN KEY (applies_when_rule_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Only fire on loans where this is true — the Construction Order only on Light Reno, Heavy Reno, GUC or a mid-construction refinance",
     "enforced": true,
     "columns": [
      "applies_when_rule_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "One Send is four rows on transition loi.issue, all anchor_kind='transition': ordinal 1 generate_document loi_package (in_transaction, is_required); ordinal 2 send_email loi_issue to Guarantor 1 with the broker and LO copied (outbox); ordinal 3 order_vendor appraisal, which also opens the appraisal branch (outbox); ordinal 4 order_vendor budget_review with applies_when 'loan_type IN (light_reno, heavy_reno, guc) OR mid_construction' — it fires on Tom's…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "transition_id",
    "stage_id",
    "branch_id",
    "applies_when_rule_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "workflow_branches",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "A side-track that runs alongside the main sequence without moving the loan — the appraisal order and the budget Scrub or Feasibility — with what opens it, what counts as finished, and which status it holds up.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which version this branch belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — appraisal, budget_review, third_party_review"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on the Workflow tab"
    },
    {
     "name": "entity_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "vendor_order · approval · review · document_package — what the branch actually is a row of"
    },
    {
     "name": "entity_subkind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "appraisal · budget_review · title · escrow · legal · flood · insurance"
    },
    {
     "name": "owner_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Who chases it — Appraisal Manager for the appraisal, Construction Management for the budget"
    },
    {
     "name": "required_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "This branch exists at all only when this is true — a budget branch only on construction and renovation loans"
    },
    {
     "name": "opens_when_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "An alternative to being opened by a transition effect — open it as soon as this becomes true"
    },
    {
     "name": "completion_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "What counts as done — the appraisal at Final, the budget at Approved"
    },
    {
     "name": "join_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "The status the loan cannot enter until this branch completes, if any"
    },
    {
     "name": "blocks_join",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether the join is a hard block or merely shown"
    },
    {
     "name": "allows_multiple",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "More than one instance may be open — a CDA or a secondary appraisal is a second appraisal branch"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order on the Workflow tab"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this branch came from"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_branches_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "workflow_branches_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "workflow_branches_entity_kind_check",
     "sql": "CHECK (entity_kind IN ('vendor_order','approval','review','document_package'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "entity_kind",
      "values": [
       "vendor_order",
       "approval",
       "review",
       "document_package"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "workflow_branches_check",
     "sql": "CHECK (NOT blocks_join OR join_status_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "blocks_join",
         "negated": false
        }
       },
       {
        "op": "is_not_null",
        "col": "join_status_id"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which version this branch belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_owner_role_id_fkey",
     "sql": "FOREIGN KEY (owner_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Who chases it — Appraisal Manager for the appraisal, Construction Management for the budget",
     "enforced": true,
     "columns": [
      "owner_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_required_rule_id_fkey",
     "sql": "FOREIGN KEY (required_rule_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "This branch exists at all only when this is true — a budget branch only on construction and renovation loans",
     "enforced": true,
     "columns": [
      "required_rule_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_opens_when_rule_id_fkey",
     "sql": "FOREIGN KEY (opens_when_rule_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "An alternative to being opened by a transition effect — open it as soon as this becomes true",
     "enforced": true,
     "columns": [
      "opens_when_rule_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_completion_rule_id_fkey",
     "sql": "FOREIGN KEY (completion_rule_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "What counts as done — the appraisal at Final, the budget at Approved",
     "enforced": true,
     "columns": [
      "completion_rule_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_branches_join_status_id_fkey",
     "sql": "FOREIGN KEY (join_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "The status the loan cannot enter until this branch completes, if any",
     "enforced": true,
     "columns": [
      "join_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key='appraisal', entity_kind='vendor_order', entity_subkind='appraisal', opened by the One Send effect, completion_rule 'appraisal status = Final', join_status_id=internal_in_review, blocks_join=true, allows_multiple=true (the CDA and the secondary appraisal). key='budget_review', required_rule 'loan_type IN (light_reno, heavy_reno, guc) OR mid_construction', completion_rule 'budget status = Approved', owner Construction Management — and its branch_close…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "owner_role_id",
    "required_rule_id",
    "opens_when_rule_id",
    "completion_rule_id",
    "join_status_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "workflow_overlay_states",
   "area": "workflow",
   "kind": "config",
   "relation": "table",
   "purpose": "States that sit across the whole process rather than inside it — On-Hold, which leaves the loan's stage and status untouched underneath and sits rightmost on the pipeline.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which version this overlay belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — on_hold"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Display name — On-Hold"
    },
    {
     "name": "pipeline_position",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "leftmost · rightmost · inline · hidden — where it renders on Pulse"
    },
    {
     "name": "blocks_transitions",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether a loan carrying this overlay may still move"
    },
    {
     "name": "blocked_transition_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Or block only some moves — empty with blocks_transitions means block all"
    },
    {
     "name": "set_action_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_actions",
     "note": "The action that puts it on — whose grants say anyone may"
    },
    {
     "name": "clear_action_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_actions",
     "note": "The action that takes it off — whose grants say only Credit or Management may"
    },
    {
     "name": "requires_reason_to_set",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A reason is mandatory when it goes on"
    },
    {
     "name": "requires_reason_to_clear",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A reason is mandatory when it comes off"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order when more than one overlay exists"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switch it off without deleting it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this overlay came from"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "workflow_overlay_states_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "workflow_overlay_states_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "workflow_overlay_states_pipeline_position_check",
     "sql": "CHECK (pipeline_position IN ('leftmost','rightmost','inline','hidden'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "pipeline_position",
      "values": [
       "leftmost",
       "rightmost",
       "inline",
       "hidden"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "workflow_overlay_states_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which version this overlay belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_overlay_states_blocked_transition_rule_id_fkey",
     "sql": "FOREIGN KEY (blocked_transition_rule_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Or block only some moves — empty with blocks_transitions means block all",
     "enforced": true,
     "columns": [
      "blocked_transition_rule_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_overlay_states_set_action_id_fkey",
     "sql": "FOREIGN KEY (set_action_id) REFERENCES permission_actions (id)  [derived from the column]",
     "note": "The action that puts it on — whose grants say anyone may",
     "enforced": true,
     "columns": [
      "set_action_id"
     ],
     "refTable": "permission_actions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "workflow_overlay_states_clear_action_id_fkey",
     "sql": "FOREIGN KEY (clear_action_id) REFERENCES permission_actions (id)  [derived from the column]",
     "note": "The action that takes it off — whose grants say only Credit or Management may",
     "enforced": true,
     "columns": [
      "clear_action_id"
     ],
     "refTable": "permission_actions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key='on_hold', name='On-Hold', pipeline_position='rightmost', blocks_transitions=false, requires_reason_to_set=true, set_action_id → hold.set (granted to every role), clear_action_id → hold.release (granted only to Credit and Management). Eight live loans sit at 'Signed LOI On Hold' today; each becomes a loan_overlay_states row with status LOI Signed intact underneath, which is what the client meant by 'the loan keeps its stage and status underneath'.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "blocked_transition_rule_id",
    "set_action_id",
    "clear_action_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "tabs",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "The strip of tabs across the top of a loan record — one row per tab per workflow version, in the order they appear, each with its own rule for when it shows.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The published workflow version this tab belongs to. A second workflow — a DSCR-only path, a servicing path — has its own tabs, which is why nothing here is globally unique any more."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "Stable machine name: workflow, sponsor, project, loan, transaction, contacts, uw_material, communications, reporting, pulse, closing. Unique within the version, not globally."
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it says on screen, in Dan's words — UW Material, not Underwriting."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Left-to-right position. Workflow is lowest and therefore leftmost."
    },
    {
     "name": "pinned",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Stays in place when the strip scrolls on a narrow screen."
    },
    {
     "name": "surface_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "record (fields people edit), report (read-only columns) or task_list (the Workflow tab, which renders the per-loan task list rather than fields)."
    },
    {
     "name": "max_access",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The ceiling for every role no matter what the permission matrix grants. Pulse is 'read' for everyone including Admin — a property of the surface, not of any role."
    },
    {
     "name": "stage_from_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Hidden until the loan has reached this stage. NULL means always visible."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "An extra rule for showing the tab at all, over and above the stage."
    },
    {
     "name": "hidden_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The sentence printed under the tab strip when this tab is suppressed, so nothing looks broken or missing."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True where the team chose this and the client has not confirmed it. The screen shows a marker while it is true."
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What was assumed and why, shown on the marker."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where it came from — Jonathan's sheet row, Dan's document, a named session."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off rather than deleted, so a past loan can still be explained."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "tabs_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "tabs_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "tabs_workflow_version_id_ordinal_key",
     "sql": "UNIQUE (workflow_version_id, ordinal) DEFERRABLE INITIALLY DEFERRED — so a reorder can happen in one transaction",
     "note": "so a reorder can happen in one transaction",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "tabs_id_workflow_version_id_key",
     "sql": "UNIQUE (id, workflow_version_id) — exists only so field_groups can carry a composite foreign key and cannot point at a tab from a different version",
     "note": "exists only so field_groups can carry a composite foreign key and cannot point at a tab from a different version",
     "enforced": true,
     "columns": [
      "id",
      "workflow_version_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "tabs_surface_kind_check",
     "sql": "CHECK (surface_kind IN ('record', 'report', 'task_list'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "surface_kind",
      "values": [
       "record",
       "report",
       "task_list"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "tabs_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The published workflow version this tab belongs to. A second workflow — a DSCR-only path, a servicing path — has its own tabs, which is why nothing here is globally unique any more.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "tabs_stage_from_id_fkey",
     "sql": "FOREIGN KEY (stage_from_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Hidden until the loan has reached this stage. NULL means always visible.",
     "enforced": true,
     "columns": [
      "stage_from_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "tabs_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "An extra rule for showing the tab at all, over and above the stage.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key 'pulse', label 'Pulse', ordinal 100, surface_kind 'report', max_access 'read', stage_from_id NULL, hidden_reason NULL, source_note 'Jonathan''s Pulse-Pipeline-Fields sheet; D-009 removed editing from the pipeline — \"This looks just like lending-wise.\"' The max_access 'read' is what makes Pulse read-only for Admin as well, without writing Admin into a denial rule.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "stage_from_id",
    "condition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "field_groups",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "A named block of fields inside a tab — the thing that opens in its own popup, and the unit the platform reveals or hides as a whole, because a half-filled group reads as broken.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Carried on the row so the composite foreign key to tabs can prove the group and its tab belong to the same version."
    },
    {
     "name": "tab_id",
     "type": "uuid",
     "key": "fk",
     "ref": "tabs",
     "note": "The tab this group sits on."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "Stable machine name — pre_approval_milestones, appraisal, budget, refinance_facts, loan_documents, post_funding, ungrouped."
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The popup's title, in Dan's words — 'Loan Documents (Lightning Docs)'."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Where the group sits down the tab."
    },
    {
     "name": "render_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How it opens: inline, popup, accordion, table, or read_only_card. Today everything on Transaction is popup; the column exists because a second workflow will not want that."
    },
    {
     "name": "dialog_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "form (holds one input and closes when it saves) or working (holds several independent actions and stays open, refreshing in place). D-046: only a decision that ends the stage closes a working dialog."
    },
    {
     "name": "column_count",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "How many columns the grid inside the popup lays out on, 1 to 4. Fields claim col_span cells of it."
    },
    {
     "name": "repeat_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "none, or party — a group that renders once per related party row."
    },
    {
     "name": "repeat_party_role",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which loan_parties.role the group repeats over: guarantor, broker, title, escrow, legal, insurance, appraiser, budget_vendor. N is unbounded because the instances are rows, not columns."
    },
    {
     "name": "repeat_label_template",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The heading on each instance — 'Guarantor {n}', 'Title Agent {n}', 'Broker {n}'."
    },
    {
     "name": "min_instances",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "How many must exist before the group counts as complete — 1 guarantor."
    },
    {
     "name": "max_instances",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "NULL means unbounded, which is the case for every repeater the record names."
    },
    {
     "name": "stage_from_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The group appears once the loan has reached this stage and then stays. This is D-027's per-group gating, now a row."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "A permutation rule on top of the stage — Refinance facts only on a refinance, Budget only on construction and renovation."
    },
    {
     "name": "hidden_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the tab says when this group is suppressed — 'Opens when the capital partner has approved'. Counted into the 'N groups hidden' line."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until the client confirms it."
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What was assumed."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "field_groups_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "field_groups_tab_id_key_key",
     "sql": "UNIQUE (tab_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "tab_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "field_groups_tab_id_ordinal_key",
     "sql": "UNIQUE (tab_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "tab_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "field_groups_id_workflow_version_id_key",
     "sql": "UNIQUE (id, workflow_version_id) — so field_definitions can carry the same composite key trick",
     "note": "so field_definitions can carry the same composite key trick",
     "enforced": true,
     "columns": [
      "id",
      "workflow_version_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "field_groups_tab_id_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (tab_id, workflow_version_id) REFERENCES tabs (id, workflow_version_id) — a group can never point at a tab from another workflow version",
     "note": "a group can never point at a tab from another workflow version",
     "enforced": true,
     "columns": [
      "tab_id",
      "workflow_version_id"
     ],
     "refTable": "tabs",
     "refColumns": [
      "id",
      "workflow_version_id"
     ],
     "composite": true
    },
    {
     "kind": "foreign_key",
     "name": "field_groups_stage_from_id_fkey",
     "sql": "FOREIGN KEY (stage_from_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The group appears once the loan has reached this stage and then stays. This is D-027's per-group gating, now a row.",
     "enforced": true,
     "columns": [
      "stage_from_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_groups_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "A permutation rule on top of the stage — Refinance facts only on a refinance, Budget only on construction and renovation.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Two real rows. (1) Transaction · Loan Documents (Lightning Docs): key 'loan_documents', ordinal 50, render_mode 'popup', dialog_kind 'form', column_count 2, repeat_kind 'none', stage_from_id = Investor Review, hidden_reason 'Opens when the capital partner has approved', source_note 'Jonathan''s Transaction sheet; D-027 and D-031 — visible immediately to the Closing role, which is a grant on the group, not a second stage rule.' (2) Sponsor · Guarantor: key…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "tab_id",
    "stage_from_id",
    "condition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "field_definitions",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "Every field the platform knows about — what it is called, what kind of value it holds, which group it sits in, from which stage it appears, and where its value is actually stored.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier (existing)"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW. The version this field belongs to. Two versions may both describe loans.note_rate, which is why UNIQUE (entity, field) has to go."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "NEW. Stable machine name — buy_rate, appraisal_status, upb, guarantor_exposure. Unique within the version. Every other table in this domain points at the field by id, but rules and imports quote the…"
    },
    {
     "name": "field_group_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_groups",
     "note": "NEW. Replaces the old tab text CHECK and group_key free text. The tab is reached through the group, so a field cannot disagree with its group about which tab it is on. Ungrouped fields get a seeded…"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — Dan's words (existing)."
    },
    {
     "name": "data_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. text, long_text, number, money, percent, date, datetime, boolean, enum, multi_enum, entity_ref, file, computed, section_header, help_note. The last two are display-only rows that give a group…"
    },
    {
     "name": "option_set_id",
     "type": "uuid",
     "key": "fk",
     "ref": "option_sets",
     "note": "NEW. Required for enum and multi_enum — the list of choices, held as rows."
    },
    {
     "name": "entity_ref_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. For entity_ref, which table the value points at — parties, users, capital_partners, vendor_orders."
    },
    {
     "name": "storage",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW, and the hinge of the whole design: column (a typed column on a core table), overlay (a row in custom_field_values), computed (never stored, worked out on read) or none (a section header)."
    },
    {
     "name": "entity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing, now meaningful only when storage = 'column'. Which table the column is on. The old six-value CHECK is dropped, because loan_requirements, findings and track_record_projects all need…"
    },
    {
     "name": "field",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing. The column name on that table."
    },
    {
     "name": "unit",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. usd, percent, bps, days, business_days, sqft — what the number means, separate from how it prints."
    },
    {
     "name": "format",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. How it renders — currency0, percent3, date_short, datetime_tz."
    },
    {
     "name": "numeric_scale",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "NEW. Decimal places held, for overlay numbers that have no column to inherit a scale from."
    },
    {
     "name": "placeholder",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. The grey hint inside an empty control."
    },
    {
     "name": "help_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. The sentence under the control — where 'Minimum Ownership' explains the 51% rule."
    },
    {
     "name": "default_value",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "NEW. What a new record starts with."
    },
    {
     "name": "computed_field_id",
     "type": "uuid",
     "key": "fk",
     "ref": "computed_fields",
     "note": "NEW. Required when storage = 'computed' — the formula that produces the value and the sentence that shows its working."
    },
    {
     "name": "stage_from_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Existing. Visible once the loan has REACHED this stage, and then it stays. In practice the group's own stage_from usually governs; this is for the field that arrives later than its group."
    },
    {
     "name": "stage_until_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "NEW. The last stage it is shown at. Deliberately unused on record tabs — a field that vanishes mid-loan reads as data loss — and used only where the record demands it, on report columns."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "NEW. Replaces the conditions jsonb. ARV only on construction and renovation; AIV only on refinance; Weather Tight only when mid-construction; LOI Sent By Hand only when LOI Delivery is pdf."
    },
    {
     "name": "applies_to_ordinal",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. Inside a repeating group: all, primary, or non_primary. Disclosures Status is primary; the Guarantor 2+ authorization is non_primary."
    },
    {
     "name": "ineligible_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. What the card says on an instance the field does not apply to — 'Primary only' — instead of an empty control."
    },
    {
     "name": "paired_field_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "NEW. The twin this field renders beside: the Final counterpart of an Initial value, or the typed target a calculated date sits next to so the gap is visible."
    },
    {
     "name": "pair_role",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. initial, final, target or calculated — which half of the pair this row is."
    },
    {
     "name": "col_span",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "NEW. How many of the group's column_count cells the control takes."
    },
    {
     "name": "sensitivity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. none, internal or restricted. Restricted marks SSN, the identity document, Buy Rate and the sponsor credit-risk block, and is what the export and reporting layers sweep on so a field-level…"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Existing. Position inside the group."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. Marked on screen until confirmed."
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing. Jonathan's register row, Dan's document, the session that named it."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. Retired, not deleted."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "NEW"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "NEW"
    },
    {
     "name": "tab",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    },
    {
     "name": "group_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    },
    {
     "name": "visible_roles",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    },
    {
     "name": "editable_roles",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    },
    {
     "name": "required_for",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    },
    {
     "name": "conditions",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table field_definitions",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "field_definitions_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "field_definitions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "note",
     "name": "field_definitions_note",
     "sql": "DROPPED: UNIQUE (entity, field) — the single biggest blocker in the current schema, because it allows a field exactly one visibility rule for its whole life",
     "note": "the single biggest blocker in the current schema, because it allows a field exactly one visibility rule for its whole life",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "note",
     "name": "field_definitions_note1",
     "sql": "DROPPED: visible_roles text[], editable_roles text[] — two arrays cannot say 'edit until LOI Signed, read after', so they move to the RBAC domain's grant rows keyed on this table's id",
     "note": "two arrays cannot say 'edit until LOI Signed, read after', so they move to the RBAC domain's grant rows keyed on this table's id",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "note",
     "name": "field_definitions_note2",
     "sql": "DROPPED: required_for text[] — becomes field_validations rows, so the rule can be conditional and can carry the wording of its own refusal",
     "note": "becomes field_validations rows, so the rule can be conditional and can carry the wording of its own refusal",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW. The version this field belongs to. Two versions may both describe loans.note_rate, which is why UNIQUE (entity, field) has to go.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_field_group_id_fkey",
     "sql": "FOREIGN KEY (field_group_id) REFERENCES field_groups (id)  [derived from the column]",
     "note": "NEW. Replaces the old tab text CHECK and group_key free text. The tab is reached through the group, so a field cannot disagree with its group about which tab it is on. Ungrouped fields get a seeded…",
     "enforced": true,
     "columns": [
      "field_group_id"
     ],
     "refTable": "field_groups",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_option_set_id_fkey",
     "sql": "FOREIGN KEY (option_set_id) REFERENCES option_sets (id)  [derived from the column]",
     "note": "NEW. Required for enum and multi_enum — the list of choices, held as rows.",
     "enforced": true,
     "columns": [
      "option_set_id"
     ],
     "refTable": "option_sets",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_computed_field_id_fkey",
     "sql": "FOREIGN KEY (computed_field_id) REFERENCES computed_fields (id)  [derived from the column]",
     "note": "NEW. Required when storage = 'computed' — the formula that produces the value and the sentence that shows its working.",
     "enforced": true,
     "columns": [
      "computed_field_id"
     ],
     "refTable": "computed_fields",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_stage_from_id_fkey",
     "sql": "FOREIGN KEY (stage_from_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Existing. Visible once the loan has REACHED this stage, and then it stays. In practice the group's own stage_from usually governs; this is for the field that arrives later than its group.",
     "enforced": true,
     "columns": [
      "stage_from_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_stage_until_id_fkey",
     "sql": "FOREIGN KEY (stage_until_id) REFERENCES stages (id)  [derived from the column]",
     "note": "NEW. The last stage it is shown at. Deliberately unused on record tabs — a field that vanishes mid-loan reads as data loss — and used only where the record demands it, on report columns.",
     "enforced": true,
     "columns": [
      "stage_until_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "NEW. Replaces the conditions jsonb. ARV only on construction and renovation; AIV only on refinance; Weather Tight only when mid-construction; LOI Sent By Hand only when LOI Delivery is pdf.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_definitions_paired_field_id_fkey",
     "sql": "FOREIGN KEY (paired_field_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "NEW. The twin this field renders beside: the Final counterpart of an Initial value, or the typed target a calculated date sits next to so the gap is visible.",
     "enforced": true,
     "columns": [
      "paired_field_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Buy Rate: key 'buy_rate', field_group_id = Loan · Pre-approval structure, label 'Buy Rate', data_type 'percent', unit 'percent', format 'percent3', storage 'column', entity 'loan_terms', field 'buy_rate', stage_from_id = Pre-Approval, sensitivity 'restricted', source_note 'Dan, named field-level rule: \"only Credit can see it. Nobody else, including Management.\"' The rule itself is one grant row in the RBAC domain pointing at this id; what this row…",
   "existing": "field_definitions",
   "indexes": [
    "workflow_version_id",
    "field_group_id",
    "option_set_id",
    "computed_field_id",
    "stage_from_id",
    "stage_until_id",
    "condition_id",
    "paired_field_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "option_sets",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "A named list of choices a field offers — Appraisal Status, Track Record, LO Subname — held as rows so a value can be added without a release.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version this list belongs to."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "appraisal_status, track_record_status, authorization_status, lo_subname, budget_review_type, vendor_need, recourse_type."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the list is called in the admin studio."
    },
    {
     "name": "extensible",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether an admin may add values. True for LO Subname, because Dan said outright the list can be extended. False for Appraisal Status, because transitions, trigger emails and reporting views key on…"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until confirmed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "option_sets_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "option_sets_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "option_sets_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key 'appraisal_status', name 'Appraisal Status', extensible false, source_note 'Dan''s document, Pre-Processing §4.a.1. Not extensible: Challenged branches back to Under Review and Approved Pending Budget settles to Final on the budget''s approval — both are transition rules keyed on these exact values, so an added value would render but never move.' Alongside it: key 'lo_subname', extensible true, source_note 'Dan, September: \"and the list can be…",
   "existing": "",
   "indexes": [
    "workflow_version_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "option_values",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "One choice inside a list, in the order it appears, with the words the borrower sees where those differ from the words staff see.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "option_set_id",
     "type": "uuid",
     "key": "fk",
     "ref": "option_sets",
     "note": "The list this value belongs to."
    },
    {
     "name": "value",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "The stored code — approved_pending_budget. What rules, transitions and reports compare against."
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What staff see — 'Approved Pending Budget', in Dan's words."
    },
    {
     "name": "client_label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the borrower sees where that differs. NULL means the staff label is safe to show. Dan rejected 'Received' as a client-facing word, so the received value carries client_label 'Under Review'."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Position in the list, which is also the order the ladder reads in."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The value is only offered when this holds — Feasibility only on a heavy renovation, say. NULL means always offered."
    },
    {
     "name": "color",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The chip colour on Pulse, so a status reads at a glance."
    },
    {
     "name": "is_default",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "What a new record starts at — Track Record starts at No Initial."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until confirmed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired, not deleted, so an old loan still renders its old value."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "option_values_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "option_values_option_set_id_value_key",
     "sql": "UNIQUE (option_set_id, value)",
     "note": "",
     "enforced": true,
     "columns": [
      "option_set_id",
      "value"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "option_values_option_set_id_ordinal_key",
     "sql": "UNIQUE (option_set_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "option_set_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "option_values_option_set_id_fkey",
     "sql": "FOREIGN KEY (option_set_id) REFERENCES option_sets (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "option_set_id"
     ],
     "refTable": "option_sets",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "option_values_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES display_conditions (id)",
     "note": "",
     "enforced": false,
     "columns": [
      "condition_id"
     ],
     "refTable": "display_conditions",
     "refColumns": [
      "id"
     ],
     "composite": false,
     "reason": "references display_conditions, which is neither one of the 101 tables nor one of the 59 in database/schema.sql"
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "The Appraisal Status ladder, in Dan's order: requested 'Requested', invoice_sent 'Invoice Sent', paid 'Paid', received 'Received', under_review 'Under Review', challenged 'Challenged', approved_pending_budget 'Approved Pending Budget', final 'Final' — eight rows, ordinals 10 to 80. Track Record is three: no_initial 'No Initial' (is_default), initial 'Initial', complete 'Complete'. Per-guarantor Authorization is three: need 'Need', sent 'Sent', signed…",
   "existing": "",
   "indexes": [
    "option_set_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "field_validations",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "The rules a value must satisfy, and the action each one blocks when it does not — so a refusal can name the empty field instead of just saying no.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The field this rule is about."
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "required, min, max, min_length, max_length, regex, one_of, before_field, after_field, step."
    },
    {
     "name": "params",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The rule's numbers — {\"value\": 51} for Minimum Ownership, {\"other_field\": \"loi_signed_date\"} for a date ordering."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The rule only applies when this holds. MERS ID is required for loan documents only where a MERS number applies at all — the 'if applicable' the field register never formalised."
    },
    {
     "name": "blocks_action",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What is refused while the rule fails: save, loi_generation, lightning_docs, servicing_tape, or transition:<from>-><to>. Replaces the old required_for text array and lets one field block two different…"
    },
    {
     "name": "severity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "block (the action is refused) or warn (the screen says so and lets it through)."
    },
    {
     "name": "message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Exactly what the refusal says — 'MERS ID is empty'. The record insists the platform names what is unmet, so the wording is data, not a string built in code."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order failures are listed in, so the same refusal reads the same way twice."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until confirmed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "field_validations_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "field_validations_kind_check",
     "sql": "CHECK (kind IN ('required', 'min', 'max', 'min_length', 'max_length', 'regex', 'one_of', 'before_field', 'after_field', 'step'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "required",
       "min",
       "max",
       "min_length",
       "max_length",
       "regex",
       "one_of",
       "before_field",
       "after_field",
       "step"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "field_validations_severity_check",
     "sql": "CHECK (severity IN ('block', 'warn'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "severity",
      "values": [
       "block",
       "warn"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "field_validations_blocks_action_check",
     "sql": "CHECK (blocks_action IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "is_not_null",
      "col": "blocks_action"
     }
    },
    {
     "kind": "check",
     "name": "field_validations_message_check",
     "sql": "CHECK (message IS NOT NULL) — a rule that cannot explain itself is not allowed",
     "note": "a rule that cannot explain itself is not allowed",
     "enforced": true,
     "predicate": {
      "op": "is_not_null",
      "col": "message"
     }
    },
    {
     "kind": "foreign_key",
     "name": "field_validations_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The field this rule is about.",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "field_validations_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "The rule only applies when this holds. MERS ID is required for loan documents only where a MERS number applies at all — the 'if applicable' the field register never formalised.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Broker Name: kind 'required', blocks_action 'loi_generation', condition_id = 'channel_is_broker', message 'Broker name is empty', source_note 'One of the 28 LOI merge variables — and the one that reads \"Broker name (if applicable)\", which is why the requirement carries a condition rather than being unconditional.' Alongside: Minimum Ownership, kind 'min', params {\"value\": 51}, blocks_action 'save', severity 'block', message 'A guarantor must represent at…",
   "existing": "",
   "indexes": [
    "field_definition_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "computed_fields",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "A value the platform works out rather than stores — Days in Current Status, the Calculated Funding Date — named, with the sentence that shows its working on screen.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version this calculation belongs to."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "days_in_current_status, calculated_submission_date, calculated_funding_date, signed_loi_to_loi_funding_date, documents_complete_pct, initial_turn_time."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen."
    },
    {
     "name": "formula_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which implemented calculation this is: elapsed_days_since, latest_of_dates, date_plus_business_days, date_difference, ratio_of_counts, count_of_related, map_from_enum, sum_of_fields. A closed…"
    },
    {
     "name": "result_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "date, number, percent, days, text — what the value is."
    },
    {
     "name": "unit",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "days, business_days, percent."
    },
    {
     "name": "format",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How it prints."
    },
    {
     "name": "parameters",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The constants — {\"business_days\": 4}. A parameter may instead name a settings key, so the four business days can be changed in one place rather than in every formula that uses it."
    },
    {
     "name": "provenance_template",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The sentence shown beside the value: 'Later of the appraisal and budget delivery dates, plus four business days'. The record requires derived values to show their working; this is where the working…"
    },
    {
     "name": "null_behaviour",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What to render when an input is missing: hide, show_dash, or zero. A DSCR loan has no budget date, so the Calculated Submission Date degenerates and must not print a wrong answer."
    },
    {
     "name": "rounding",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "none, up, down, nearest — for the percentages."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until confirmed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "computed_fields_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "computed_fields_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "computed_fields_formula_kind_check",
     "sql": "CHECK (formula_kind IN ('elapsed_days_since','latest_of_dates','date_plus_business_days','date_difference','ratio_of_counts','count_of_related','map_from_enum','sum_of_fields'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "formula_kind",
      "values": [
       "elapsed_days_since",
       "latest_of_dates",
       "date_plus_business_days",
       "date_difference",
       "ratio_of_counts",
       "count_of_related",
       "map_from_enum",
       "sum_of_fields"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "computed_fields_null_behaviour_check",
     "sql": "CHECK (null_behaviour IN ('hide','show_dash','zero'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "null_behaviour",
      "values": [
       "hide",
       "show_dash",
       "zero"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "computed_fields_provenance_template_check",
     "sql": "CHECK (provenance_template IS NOT NULL) — a calculated value that cannot explain itself is not allowed on screen",
     "note": "a calculated value that cannot explain itself is not allowed on screen",
     "enforced": true,
     "predicate": {
      "op": "is_not_null",
      "col": "provenance_template"
     }
    },
    {
     "kind": "foreign_key",
     "name": "computed_fields_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version this calculation belongs to.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key 'calculated_funding_date', name 'Calculated Funding Date', formula_kind 'date_plus_business_days', result_type 'date', parameters {\"business_days\": {\"setting\": \"calculated_funding_business_days\", \"default\": 4}}, provenance_template 'Later of the appraisal and budget delivery dates, plus {business_days} business days', null_behaviour 'show_dash', source_note 'Dan chose the number himself: \"let''s just make it obvious. Let''s just say four business…",
   "existing": "",
   "indexes": [
    "workflow_version_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "computed_field_inputs",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "Where a calculated value gets each of its inputs — a field, another calculated value, a row on a related table, or a platform setting.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "computed_field_id",
     "type": "uuid",
     "key": "fk",
     "ref": "computed_fields",
     "note": "The calculation this input feeds."
    },
    {
     "name": "input_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which slot it fills — start, end, dates, numerator, denominator."
    },
    {
     "name": "input_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "field, computed_field, related_row_column, related_row_count, loan_column, or setting."
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The field, when input_kind is 'field'. This is also the dependency edge the cache invalidator follows."
    },
    {
     "name": "input_computed_field_id",
     "type": "uuid",
     "key": "fk",
     "ref": "computed_fields",
     "note": "Another calculation, when one builds on another — the funding date builds on the submission date."
    },
    {
     "name": "related_entity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "vendor_orders, loan_requirements, loan_status_history — the table a related input reads."
    },
    {
     "name": "related_filter",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Which rows of it — {\"kind\": \"appraisal\"} picks the appraisal order out of the seven vendor kinds."
    },
    {
     "name": "related_column",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which column of the matched row — promised_delivery_date."
    },
    {
     "name": "setting_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A row in settings, when the input is a platform constant."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order within a slot that takes several values — 'latest of these dates' takes two."
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "computed_field_inputs_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "computed_field_inputs_computed_field_id_input_key_ordinal_key",
     "sql": "UNIQUE (computed_field_id, input_key, ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "computed_field_id",
      "input_key",
      "ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "computed_field_inputs_input_kind_check",
     "sql": "CHECK (input_kind IN ('field','computed_field','related_row_column','related_row_count','loan_column','setting'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "input_kind",
      "values": [
       "field",
       "computed_field",
       "related_row_column",
       "related_row_count",
       "loan_column",
       "setting"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "computed_field_inputs_check",
     "sql": "CHECK ( (input_kind = 'field' AND field_definition_id IS NOT NULL) OR (input_kind = 'computed_field' AND input_computed_field_id IS NOT NULL) OR (input_kind IN…",
     "note": "",
     "enforced": false,
     "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
    },
    {
     "kind": "check",
     "name": "computed_field_inputs_check1",
     "sql": "CHECK (input_computed_field_id IS NULL OR input_computed_field_id <> computed_field_id) — no self-reference; deeper cycles are caught at publish, not by the database",
     "note": "no self-reference; deeper cycles are caught at publish, not by the database",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "input_computed_field_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "input_computed_field_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "computed_field_id"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "computed_field_inputs_computed_field_id_fkey",
     "sql": "FOREIGN KEY (computed_field_id) REFERENCES computed_fields (id)  [derived from the column]",
     "note": "The calculation this input feeds.",
     "enforced": true,
     "columns": [
      "computed_field_id"
     ],
     "refTable": "computed_fields",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "computed_field_inputs_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The field, when input_kind is 'field'. This is also the dependency edge the cache invalidator follows.",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "computed_field_inputs_input_computed_field_id_fkey",
     "sql": "FOREIGN KEY (input_computed_field_id) REFERENCES computed_fields (id)  [derived from the column]",
     "note": "Another calculation, when one builds on another — the funding date builds on the submission date.",
     "enforced": true,
     "columns": [
      "input_computed_field_id"
     ],
     "refTable": "computed_fields",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Calculated Submission Date takes two rows, both input_key 'dates': ordinal 1 — input_kind 'related_row_column', related_entity 'vendor_orders', related_filter {\"kind\":\"appraisal\"}, related_column 'promised_delivery_date'; ordinal 2 — the same with {\"kind\":\"budget_review\"}. Calculated Funding Date then takes two rows: input_key 'start', input_kind 'computed_field', input_computed_field_id = Calculated Submission Date; and input_key 'business_days'…",
   "existing": "",
   "indexes": [
    "computed_field_id",
    "field_definition_id",
    "input_computed_field_id"
   ],
   "triggers": []
  },
  {
   "name": "custom_field_values",
   "area": "forms",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Where the value lives for any field an admin added after go-live — one row per field per record, typed so the platform can still sort, filter and total on it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier (existing)"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "NEW, denormalised. Nearly every read is 'give me this loan's whole overlay', and this turns that into one index scan instead of a join through four entity types."
    },
    {
     "name": "entity_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing. Which table the record is on — loans, loan_parties, vendor_orders, loan_closing, loan_requirements."
    },
    {
     "name": "entity_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Existing. Which row. For a per-guarantor overlay field this is the loan_parties row, so a repeating group needs no instance table of its own."
    },
    {
     "name": "instance_ordinal",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "NEW. Only for a repeating group that is not backed by a party row — a table of budget lines, say. NULL for everything the record names today."
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "Existing. Which field this is a value of."
    },
    {
     "name": "value_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. Text, long text, and the stored code of an enum."
    },
    {
     "name": "value_numeric",
     "type": "numeric(18,6)",
     "key": "",
     "ref": "",
     "note": "NEW. Number, money and percent — one wide type rather than three, with the scale carried on the definition."
    },
    {
     "name": "value_boolean",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW."
    },
    {
     "name": "value_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "NEW."
    },
    {
     "name": "value_timestamptz",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "NEW."
    },
    {
     "name": "value_uuid",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "NEW. An entity_ref — the party or user the field points at."
    },
    {
     "name": "value_json",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "NEW. Only for multi_enum and file lists, where the value genuinely is a collection. Everything scalar goes in a typed column, which is what makes the overlay sortable."
    },
    {
     "name": "updated_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Existing. Who last wrote it — the same audit obligation as a typed column."
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Existing. When this row last changed."
    },
    {
     "name": "value",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table custom_field_values",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "custom_field_values_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "note",
     "name": "custom_field_values_note",
     "sql": "REPLACED: UNIQUE (entity_type, entity_id, field_definition_id) — widened by the natural-key index below to allow repeating instances",
     "note": "widened by the natural-key index below to allow repeating instances",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "check",
     "name": "custom_field_values_check",
     "sql": "CHECK (num_nonnulls(value_text, value_numeric, value_boolean, value_date, value_timestamptz, value_uuid, value_json) = 1) — exactly one typed column populated, so 'which column holds this'…",
     "note": "exactly one typed column populated, so 'which column holds this'…",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "num_nonnulls",
       "args": [
        {
         "e": "col",
         "col": "value_text"
        },
        {
         "e": "col",
         "col": "value_numeric"
        },
        {
         "e": "col",
         "col": "value_boolean"
        },
        {
         "e": "col",
         "col": "value_date"
        },
        {
         "e": "col",
         "col": "value_timestamptz"
        },
        {
         "e": "col",
         "col": "value_uuid"
        },
        {
         "e": "col",
         "col": "value_json"
        }
       ]
      },
      "cmp": "=",
      "right": {
       "e": "lit",
       "value": 1
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "custom_field_values_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "custom_field_values_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "custom_field_values_updated_by_fkey",
     "sql": "FOREIGN KEY (updated_by) REFERENCES users (id)  [derived from the column]",
     "note": "Existing. Who last wrote it — the same audit obligation as a typed column.",
     "enforced": true,
     "columns": [
      "updated_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Guarantor Exposure — a field the record names as new and unowned, so an admin adds it after go-live rather than in a release: one field_definitions row (key 'guarantor_exposure', group Sponsor · Guarantor {n}, data_type 'money', storage 'overlay', condition 'guarantor_is_repeat'), then for loan 2026-014 guarantor 2 the value row is (loan_id 2026-014, entity_type 'loan_parties', entity_id <Maria Lopez's loan_parties row>, instance_ordinal NULL…",
   "existing": "custom_field_values",
   "indexes": [
    "loan_id",
    "field_definition_id",
    "updated_by"
   ],
   "triggers": []
  },
  {
   "name": "column_sets",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "A named set of columns for a read-only surface — the Pulse queue, the Outstanding Item by Loan report — built from the same field catalogue the tabs are built from.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version these columns belong to."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "pulse_queue_default, pulse_board_default, report_outstanding_items, report_appraisal_status, report_investor_tape."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called when a person picks it."
    },
    {
     "name": "surface",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "pulse_queue, pulse_board, or report."
    },
    {
     "name": "report_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which report, when surface is 'report' — outstanding_items, appraisal_status, budget_status, loan_summary, investor_tape, servicing_tape."
    },
    {
     "name": "is_default",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "What opens before anyone picks anything."
    },
    {
     "name": "exportable_to",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "pdf, excel, csv — Pulse exports to PDF and Excel; the investor tape is a csv of seven columns."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True for the investor tape and the IC summary, whose formats the client still owes."
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What was assumed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    },
    {
     "name": "user_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table saved_views",
     "inherited": true
    },
    {
     "name": "columns",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table saved_views",
     "inherited": true
    },
    {
     "name": "filters",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table saved_views",
     "inherited": true
    },
    {
     "name": "sort",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table saved_views",
     "inherited": true
    },
    {
     "name": "shared",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table saved_views",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "column_sets_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "column_sets_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "column_sets_surface_check",
     "sql": "CHECK (surface IN ('pulse_queue', 'pulse_board', 'report'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "surface",
      "values": [
       "pulse_queue",
       "pulse_board",
       "report"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "column_sets_check",
     "sql": "CHECK (surface <> 'report' OR report_key IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "surface"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "report"
        }
       },
       {
        "op": "is_not_null",
        "col": "report_key"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "column_sets_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "key 'report_investor_tape', name 'Investor tape', surface 'report', report_key 'investor_tape', exportable_to {csv}, is_assumption true, assumption_note 'Dan named two of the seven columns — address and rate. The other five are ours.', source_note 'Dan, 31 July: \"it''s just seven things. Address, rate…\"' Being a column set rather than a view means the five guessed columns are replaced by editing rows when the answer arrives, not by a release.",
   "existing": "saved_views",
   "indexes": [
    "workflow_version_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "column_set_columns",
   "area": "forms",
   "kind": "config",
   "relation": "table",
   "purpose": "One column on a read-only surface — which field it shows, where it sits, and the stages it appears between, because Pulse drops the appraisal and budget columns once the loan is approved.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "column_set_id",
     "type": "uuid",
     "key": "fk",
     "ref": "column_sets",
     "note": "The set this column belongs to."
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The field being shown. Following this to its group and tab is what lets every cell say where the value is actually edited — the back-pointer the record demands, free rather than maintained."
    },
    {
     "name": "computed_field_id",
     "type": "uuid",
     "key": "fk",
     "ref": "computed_fields",
     "note": "Used instead, for a column that is purely derived — Days in Current Status."
    },
    {
     "name": "label_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A shorter heading for a narrow column. NULL keeps the field's own label, including whichever field_variant is in force."
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Left-to-right position."
    },
    {
     "name": "width",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "Starting width in pixels; a person's own resize lands in saved_views, not here."
    },
    {
     "name": "pinned",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Frozen at the left when the grid scrolls sideways."
    },
    {
     "name": "align",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "left, right or center — money and dates right, text left."
    },
    {
     "name": "stage_from_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The first stage the column appears at. Sub-Status appears at Pre-Approval; the appraisal columns at Pre-Processing."
    },
    {
     "name": "stage_until_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The last stage it is shown at. This is the one place the platform takes something away: at Approved the appraisal, budget, VOM, Payoff, track record and authorization columns go, because that work is…"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "A permutation rule on the column — a budget column on a Bridge loan is noise."
    },
    {
     "name": "aggregate",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "none, sum, count, avg, min, max — what the totals row does with it."
    },
    {
     "name": "sortable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether a person may sort on it. False for an overlay field with no index, which is how the design stays honest about what it can afford."
    },
    {
     "name": "filterable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether it appears in the filter bar. Turning this on for an overlay field is what creates that field's partial index."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marked on screen until confirmed."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Switched off, never deleted."
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "column_set_columns_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "column_set_columns_column_set_id_ordinal_key",
     "sql": "UNIQUE (column_set_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "column_set_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "column_set_columns_check",
     "sql": "CHECK (num_nonnulls(field_definition_id, computed_field_id) = 1)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "num_nonnulls",
       "args": [
        {
         "e": "col",
         "col": "field_definition_id"
        },
        {
         "e": "col",
         "col": "computed_field_id"
        }
       ]
      },
      "cmp": "=",
      "right": {
       "e": "lit",
       "value": 1
      }
     }
    },
    {
     "kind": "check",
     "name": "column_set_columns_aggregate_check",
     "sql": "CHECK (aggregate IN ('none','sum','count','avg','min','max'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "aggregate",
      "values": [
       "none",
       "sum",
       "count",
       "avg",
       "min",
       "max"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "column_set_columns_align_check",
     "sql": "CHECK (align IN ('left','right','center'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "align",
      "values": [
       "left",
       "right",
       "center"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_column_set_id_fkey",
     "sql": "FOREIGN KEY (column_set_id) REFERENCES column_sets (id)  [derived from the column]",
     "note": "The set this column belongs to.",
     "enforced": true,
     "columns": [
      "column_set_id"
     ],
     "refTable": "column_sets",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The field being shown. Following this to its group and tab is what lets every cell say where the value is actually edited — the back-pointer the record demands, free rather than maintained.",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_computed_field_id_fkey",
     "sql": "FOREIGN KEY (computed_field_id) REFERENCES computed_fields (id)  [derived from the column]",
     "note": "Used instead, for a column that is purely derived — Days in Current Status.",
     "enforced": true,
     "columns": [
      "computed_field_id"
     ],
     "refTable": "computed_fields",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_stage_from_id_fkey",
     "sql": "FOREIGN KEY (stage_from_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The first stage the column appears at. Sub-Status appears at Pre-Approval; the appraisal columns at Pre-Processing.",
     "enforced": true,
     "columns": [
      "stage_from_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_stage_until_id_fkey",
     "sql": "FOREIGN KEY (stage_until_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The last stage it is shown at. This is the one place the platform takes something away: at Approved the appraisal, budget, VOM, Payoff, track record and authorization columns go, because that work is…",
     "enforced": true,
     "columns": [
      "stage_until_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "column_set_columns_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "A permutation rule on the column — a budget column on a Bridge loan is noise.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Appraisal Status on the Pulse queue: column_set 'pulse_queue_default', field_definition = appraisal_status, ordinal 220, align 'left', stage_from_id = Pre-Processing, stage_until_id = Investor Review, aggregate 'none', sortable true, source_note 'Jonathan''s Pulse sheet lists it from Pre-Processing; D-028 drops it at Approved — \"that work is done.\"' Beside it, Total Loan Amount: aggregate 'sum' for the totals row, stage_from NULL (every phase), and no…",
   "existing": "",
   "indexes": [
    "column_set_id",
    "field_definition_id",
    "computed_field_id",
    "stage_from_id",
    "stage_until_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "roles",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "The named roles — Credit, Client Management, Closing and the rest — plus the roles that only exist relative to one loan (\"the loan officer on this loan\") and the roles an outside party holds through a link rather than a login.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Empty means the role exists in every workflow. Spreo's twelve roles are empty; a second product line can add its own without touching them."
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "Machine name: credit, client_management, third_party_review, internal_underwrite, closing, management, admin."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — the client's words."
    },
    {
     "name": "description",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What this role owns, in a sentence, taken from 05-roles.md."
    },
    {
     "name": "role_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "base — granted to a person. derived — true only relative to one loan, never granted. external — held by an outside party through a link, never a login."
    },
    {
     "name": "principal_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "user, party or system. Matches events.actor_kind, so the audit and the matrix speak the same language."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Derived roles only: what has to be true of the loan for this role to apply to this person."
    },
    {
     "name": "rank",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "Display order only. It is deliberately NOT a seniority that implies access — Management is not a superset of Credit, because Credit alone sees Buy Rate."
    },
    {
     "name": "is_system",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Cannot be deleted. Only system roles may hold override grants."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired roles keep their history; they stop resolving."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The build chose this and the client has not confirmed it — renders visibly on screen until it is."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where it came from: \"Sheet1 row 33\", \"Dan 2026-08-06\"."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created."
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed."
    },
    {
     "name": "permissions",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table roles",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "roles_workflow_id_key_key",
     "sql": "UNIQUE NULLS NOT DISTINCT (workflow_id, key) — two workflows may each own a role called 'credit'; one workflow may not own two",
     "note": "two workflows may each own a role called 'credit'; one workflow may not own two",
     "enforced": true,
     "columns": [
      "workflow_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "unique",
     "name": "roles_id_role_kind_key",
     "sql": "UNIQUE (id, role_kind) — the composite target that lets user_roles and portal_links refuse the wrong kind declaratively",
     "note": "the composite target that lets user_roles and portal_links refuse the wrong kind declaratively",
     "enforced": true,
     "columns": [
      "id",
      "role_kind"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "roles_role_kind_check",
     "sql": "CHECK (role_kind IN ('base','derived','external'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "role_kind",
      "values": [
       "base",
       "derived",
       "external"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "roles_principal_kind_check",
     "sql": "CHECK (principal_kind IN ('user','party','system'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "principal_kind",
      "values": [
       "user",
       "party",
       "system"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "roles_check",
     "sql": "CHECK ((role_kind = 'derived') = (condition_id IS NOT NULL)) — a derived role without a condition is a base role by accident",
     "note": "a derived role without a condition is a base role by accident",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "role_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "derived"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "condition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "roles_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Empty means the role exists in every workflow. Spreo's twelve roles are empty; a second product line can add its own without touching them.",
     "enforced": true,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "roles_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Derived roles only: what has to be true of the loan for this role to apply to this person.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('credit', 'Credit', 'All of Pre-Approval — the Permutations, the Needs List, the LOI package, the appraisal order', role_kind 'base', principal_kind 'user', is_system true, source_note 'Sheet1 row 31: \"For creating the LOI\"') and, beside it, ('owner_lo', 'Loan Officer on this loan', role_kind 'derived', principal_kind 'user', condition_id → lo_is_me) and ('guarantor_portal', 'Guarantor, through their own link', role_kind 'external', principal_kind…",
   "existing": "roles",
   "indexes": [
    "workflow_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "role_parents",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "Which roles inherit from which — and how a contextual role attaches, so \"the loan officer on this loan\" can only ever fire for someone who already holds Loan Officer.",
   "columns": [
    {
     "name": "child_role_id",
     "type": "uuid",
     "key": "pk",
     "ref": "roles",
     "note": "The role that inherits."
    },
    {
     "name": "parent_role_id",
     "type": "uuid",
     "key": "pk",
     "ref": "roles",
     "note": "The role whose grants it inherits. A derived role names every base role it may attach to — in_my_queue has two parents, Third-Party Review and Internal Underwrite."
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why this edge exists, in a sentence."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created."
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "role_parents_pkey",
     "sql": "PRIMARY KEY (child_role_id, parent_role_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "child_role_id",
      "parent_role_id"
     ]
    },
    {
     "kind": "check",
     "name": "role_parents_check",
     "sql": "CHECK (child_role_id <> parent_role_id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "child_role_id"
      },
      "cmp": "<>",
      "right": {
       "e": "col",
       "col": "parent_role_id"
      }
     }
    },
    {
     "kind": "trigger",
     "name": "role_parents_no_role_cycle",
     "sql": "Trigger refuses a cycle and refuses a chain deeper than 4 — the resolver walks this on every request and an unbounded graph is a denial of service",
     "note": "the resolver walks this on every request and an unbounded graph is a denial of service",
     "enforced": true,
     "trigger": "no_role_cycle"
    },
    {
     "kind": "note",
     "name": "role_parents_note",
     "sql": "FK both columns ON DELETE RESTRICT — nothing here is deleted",
     "note": "nothing here is deleted",
     "enforced": false,
     "reason": "a design note, not a constraint"
    }
   ],
   "pkColumns": [
    "child_role_id",
    "parent_role_id"
   ],
   "pkSource": "primary_key",
   "seedExample": "('in_my_queue' → 'third_party_review') and ('in_my_queue' → 'internal_underwrite') — the two parentRoles from the Cerbos sketch in 13-system-design.md Part 3, as two rows. Also ('client_management_team_lead' → 'client_management'), so the Team Lead sees everything a client manager sees plus the assign action. Admin is deliberately NOT seeded as a parent of anything: it holds one wildcard grant at the workflow root instead, so it is visible in one row…",
   "existing": "",
   "indexes": [],
   "triggers": [
    "no_role_cycle"
   ]
  },
  {
   "name": "permission_resources",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "One tree of everything a permission can be attached to — the workflow, a surface, a tab, a field group, a single field, an action, a transition, an email template, a report — so that a grant written high up covers everything beneath it and only the exceptions need their own row.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which workflow this resource belongs to."
    },
    {
     "name": "parent_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_resources",
     "note": "The thing it sits inside. Buy Rate sits inside the Loan tab's pre-approval structure group, which sits inside the Loan tab, which sits inside the Sponsor·Project·Loan surface. This chain is the…"
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "workflow, surface, tab, field_group, field, action_group, transition, template, report, requirement_type, review_layer, portal_view."
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name."
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — the client's words. UW Material, not Underwriting."
    },
    {
     "name": "path",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "The whole ancestry as one string, so the walk from a field up to the workflow is a single index scan rather than a recursive query on every render."
    },
    {
     "name": "depth",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "How far down the tree it sits. Deeper beats shallower when two grants disagree."
    },
    {
     "name": "resolution_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "inherit — if no grant here matches you, the grants above still apply. sealed — any grant here silences everything above for everyone, so whoever is not named gets nothing. Buy Rate is sealed: one row…"
    },
    {
     "name": "default_effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What happens when nothing matches anywhere: hidden for anything you look at, deny for anything you do."
    },
    {
     "name": "is_sensitive",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Buy Rate, SSN, the identity document, the sponsor credit-risk block. Forces sealed mode, and is the same mark the reporting replica reads to mask the column there."
    },
    {
     "name": "tab_id",
     "type": "uuid",
     "key": "fk",
     "ref": "tabs",
     "note": "The owning row, when kind is tab. Exactly one of the six typed pointers is filled, and which one is decided by kind."
    },
    {
     "name": "field_group_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_groups",
     "note": "The owning row, when kind is field_group."
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The owning row, when kind is field."
    },
    {
     "name": "transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The owning row, when kind is transition — this is where \"which role may make this move\" finally has a home."
    },
    {
     "name": "email_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The owning row, when kind is template — so \"who sends the Final Approval request\" is a grant, not a code branch."
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_types",
     "note": "The owning row, when kind is requirement_type."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired resources stop resolving."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which surface in 05-roles.md or which field in Jon's register it stands for."
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "permission_resources_workflow_id_kind_key_key",
     "sql": "UNIQUE NULLS NOT DISTINCT (workflow_id, kind, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_id",
      "kind",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "unique",
     "name": "permission_resources_path_key",
     "sql": "UNIQUE (path)",
     "note": "",
     "enforced": true,
     "columns": [
      "path"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "permission_resources_kind_check",
     "sql": "CHECK (kind IN ('workflow','surface','tab','field_group','field','action_group','transition','template','report','requirement_type','review_layer','portal_view'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "workflow",
       "surface",
       "tab",
       "field_group",
       "field",
       "action_group",
       "transition",
       "template",
       "report",
       "requirement_type",
       "review_layer",
       "portal_view"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_resources_resolution_mode_check",
     "sql": "CHECK (resolution_mode IN ('inherit','sealed'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "resolution_mode",
      "values": [
       "inherit",
       "sealed"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_resources_check",
     "sql": "CHECK (parent_id IS NOT NULL OR kind = 'workflow')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_not_null",
        "col": "parent_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "kind"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "workflow"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Which workflow this resource belongs to.",
     "enforced": true,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_parent_id_fkey",
     "sql": "FOREIGN KEY (parent_id) REFERENCES permission_resources (id)  [derived from the column]",
     "note": "The thing it sits inside. Buy Rate sits inside the Loan tab's pre-approval structure group, which sits inside the Loan tab, which sits inside the Sponsor·Project·Loan surface. This chain is the…",
     "enforced": true,
     "columns": [
      "parent_id"
     ],
     "refTable": "permission_resources",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_tab_id_fkey",
     "sql": "FOREIGN KEY (tab_id) REFERENCES tabs (id)  [derived from the column]",
     "note": "The owning row, when kind is tab. Exactly one of the six typed pointers is filled, and which one is decided by kind.",
     "enforced": true,
     "columns": [
      "tab_id"
     ],
     "refTable": "tabs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_field_group_id_fkey",
     "sql": "FOREIGN KEY (field_group_id) REFERENCES field_groups (id)  [derived from the column]",
     "note": "The owning row, when kind is field_group.",
     "enforced": true,
     "columns": [
      "field_group_id"
     ],
     "refTable": "field_groups",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The owning row, when kind is field.",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_transition_id_fkey",
     "sql": "FOREIGN KEY (transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The owning row, when kind is transition — this is where \"which role may make this move\" finally has a home.",
     "enforced": true,
     "columns": [
      "transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_email_template_id_fkey",
     "sql": "FOREIGN KEY (email_template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The owning row, when kind is template — so \"who sends the Final Approval request\" is a grant, not a code branch.",
     "enforced": true,
     "columns": [
      "email_template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_resources_requirement_type_id_fkey",
     "sql": "FOREIGN KEY (requirement_type_id) REFERENCES requirement_types (id)  [derived from the column]",
     "note": "The owning row, when kind is requirement_type.",
     "enforced": true,
     "columns": [
      "requirement_type_id"
     ],
     "refTable": "requirement_types",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "kind 'field', key 'buy_rate', label 'Buy Rate', path 'wf:spreo/loan_record/loan/pre_approval_structure/buy_rate', depth 5, resolution_mode 'sealed', is_sensitive true, default_effect 'hidden', source_note 'Dan: only Credit can see it. Nobody else, including Management.' Above it: kind 'field_group', key 'pre_approval_structure', resolution_mode 'inherit'. Above that: kind 'surface', key 'sponsor_project_loan' — the row in the 05-roles.md matrix. Also kind…",
   "existing": "",
   "indexes": [
    "workflow_id",
    "parent_id",
    "tab_id",
    "field_group_id",
    "field_definition_id",
    "transition_id",
    "email_template_id",
    "requirement_type_id"
   ],
   "triggers": []
  },
  {
   "name": "permission_actions",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "The verbs the platform offers — generate the LOI, remove a Needs List item, approve a review, raise a finding, send a template, override No Fly, override a gate, move a status, assign, put on hold — each with whether it needs a reason, whether it needs a note, and whether it is offered as a button at all.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Empty means every workflow."
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name: remove_needs_item, add_needs_item, generate_loi, approve_review, raise_finding, clear_finding, send_template, override_no_fly, override_gate, move_status, assign_seat, place_hold…"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called."
    },
    {
     "name": "verb",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The real verb on the button — \"Remove item\", \"Generate LOI\" — because the quick-action registry promotes the first action to a button carrying its own words."
    },
    {
     "name": "resource_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which kind of resource this action may be granted against. move_status and override_gate take a transition; send_template takes a template; remove_needs_item takes a requirement_type or the UW…"
    },
    {
     "name": "requires_reason",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The action cannot be recorded without a written reason — every override, every hold, every soft removal."
    },
    {
     "name": "requires_note",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A note is required whatever the outcome. Every review decision carries one, even an approval."
    },
    {
     "name": "is_override",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "This action exists to pass a gate. It always needs a reason, it is always logged, and only a system role may hold it."
    },
    {
     "name": "surfaced_as",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "button, menu, none, or email_instead. Dan's rule: if something is rare it is an email, not a control. A client manager's removal is email_instead, so the screen offers the template rather than a…"
    },
    {
     "name": "redirect_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "When surfaced_as is email_instead, the template the guidance offers — \"ask Credit\"."
    },
    {
     "name": "default_effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "deny, almost always. An action nobody has been granted is an action nobody may take."
    },
    {
     "name": "refusal_code",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "403 by default; 409 where the refusal is a gate rather than a grant."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired actions stop resolving."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which decision or which line of 05-roles.md it encodes."
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "permission_actions_workflow_id_key_key",
     "sql": "UNIQUE NULLS NOT DISTINCT (workflow_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "check",
     "name": "permission_actions_surfaced_as_check",
     "sql": "CHECK (surfaced_as IN ('button','menu','none','email_instead'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "surfaced_as",
      "values": [
       "button",
       "menu",
       "none",
       "email_instead"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_actions_check",
     "sql": "CHECK (surfaced_as <> 'email_instead' OR redirect_template_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "surfaced_as"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "email_instead"
        }
       },
       {
        "op": "is_not_null",
        "col": "redirect_template_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "permission_actions_check1",
     "sql": "CHECK (NOT is_override OR requires_reason) — an override without a recorded reason is not an override, it is a hole",
     "note": "an override without a recorded reason is not an override, it is a hole",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "is_override",
         "negated": false
        }
       },
       {
        "op": "bool_col",
        "col": "requires_reason",
        "negated": false
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "permission_actions_default_effect_check",
     "sql": "CHECK (default_effect IN ('allow','deny'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "default_effect",
      "values": [
       "allow",
       "deny"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "permission_actions_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Empty means every workflow.",
     "enforced": true,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_actions_redirect_template_id_fkey",
     "sql": "FOREIGN KEY (redirect_template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "When surfaced_as is email_instead, the template the guidance offers — \"ask Credit\".",
     "enforced": true,
     "columns": [
      "redirect_template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'remove_needs_item', name 'Remove a Needs List item', verb 'Remove item', resource_kind 'requirement_type', requires_reason true, surfaced_as 'email_instead', redirect_template_id → the 'request_item_removal' template, default_effect 'deny', source_note 'Dan: \"I don''t want a button… it''s distracting.\" 05-roles.md UW Material · remove item.' That single row turns the matrix cell \"no — email Credit\" from a string a human reads into behaviour the…",
   "existing": "",
   "indexes": [
    "workflow_id",
    "redirect_template_id"
   ],
   "triggers": []
  },
  {
   "name": "permission_grants",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "The matrix itself, one row per rule: this subject, on this thing, at this point in the process, under this condition, gets this much — and this is the only table the client's outstanding view/update matrix has to land in.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published version of the process this grant belongs to. A loan pins its version at creation, so editing the matrix never re-shapes a loan already in flight."
    },
    {
     "name": "grant_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "field — something you look at, so the effect is hidden/read/edit/required. action — something you do, so the effect is allow/deny."
    },
    {
     "name": "subject_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "role, user, principal_kind, or any. \"any\" is how you write a floor that a narrower row then lifts."
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "The role, when the subject is a role. Base, derived or external — the resolver treats all three the same once it knows they apply."
    },
    {
     "name": "user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "A named person, when the rule really is about a person — a principal sends the Final Approval request to Fortress."
    },
    {
     "name": "principal_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "user, party or system, when the rule is about the kind of caller rather than the role — \"no party may ever see an internal item\"."
    },
    {
     "name": "resource_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_resources",
     "note": "What the grant is about. Write it against a surface and it covers every tab, group and field beneath; write it against one field and it covers only that."
    },
    {
     "name": "action_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_actions",
     "note": "The verb, for action grants. Empty for field grants."
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Empty means every stage."
    },
    {
     "name": "status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "Empty means every status in the stage."
    },
    {
     "name": "stage_scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "any, at, from, or until. \"until\" is Dan's handover: Credit edits until LOI Signed and reads after."
    },
    {
     "name": "boundary_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "The status that opens a \"from\" window or closes an \"until\" one."
    },
    {
     "name": "effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "hidden, read, edit, required, allow or deny."
    },
    {
     "name": "effect_rank",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "The effect as a number so the resolver can compare without a lookup — generated and stored: hidden and deny 0, read 1, edit and allow 2, required 3."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The attribute half. Empty means the grant applies to every loan this role touches."
    },
    {
     "name": "row_scope",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "When true the condition is also compiled into the list query's WHERE clause, not only checked against one row. This is what stops the Loans list drifting from the matrix."
    },
    {
     "name": "is_override",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "This grant beats a deny at the same level. Its use is always recorded with a reason. Only a system role may hold one."
    },
    {
     "name": "exempt_from_stage_downgrade",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "This grant survives a later grant that narrows the same role at a later status — Credit keeps document removal for the life of the loan even after dropping to read everywhere else."
    },
    {
     "name": "priority",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The author's tie-break, used only when two grants sit at the same level with the same specificity."
    },
    {
     "name": "subject_specificity",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "Generated: user 3, role 2, principal_kind 1, any 0. A rule about a person beats a rule about their role."
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why this rule exists, in the client's own words, so the row explains itself to a reviewer."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "\"05-roles.md row 25\", \"D-031\", \"Dan 2026-08-06\"."
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The build chose this and the client has not confirmed it — renders visibly on screen."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Deactivated rather than deleted; the revision history keeps the whole story."
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created."
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who wrote it."
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it last changed."
    },
    {
     "name": "updated_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who changed it."
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "permission_grants_check",
     "sql": "CHECK ((grant_kind = 'field') = (action_id IS NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "grant_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "field"
       }
      },
      "right": {
       "op": "is_null",
       "col": "action_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_grants_check1",
     "sql": "CHECK ((grant_kind = 'field' AND effect IN ('hidden','read','edit','required')) OR (grant_kind = 'action' AND effect IN ('allow','deny')))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "and",
        "terms": [
         {
          "op": "compare",
          "left": {
           "e": "col",
           "col": "grant_kind"
          },
          "cmp": "=",
          "right": {
           "e": "lit",
           "value": "field"
          }
         },
         {
          "op": "in",
          "col": "effect",
          "values": [
           "hidden",
           "read",
           "edit",
           "required"
          ],
          "negated": false
         }
        ]
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "compare",
          "left": {
           "e": "col",
           "col": "grant_kind"
          },
          "cmp": "=",
          "right": {
           "e": "lit",
           "value": "action"
          }
         },
         {
          "op": "in",
          "col": "effect",
          "values": [
           "allow",
           "deny"
          ],
          "negated": false
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "permission_grants_check2",
     "sql": "CHECK exactly one subject column is filled for the declared subject_kind (role_id, user_id, principal_kind, or none for 'any')",
     "note": "",
     "enforced": false,
     "reason": "the design states this one in prose, not SQL"
    },
    {
     "kind": "check",
     "name": "permission_grants_stage_scope_check",
     "sql": "CHECK (stage_scope IN ('any','at','from','until'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "stage_scope",
      "values": [
       "any",
       "at",
       "from",
       "until"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_grants_check3",
     "sql": "CHECK (stage_scope = 'any' OR stage_id IS NOT NULL OR boundary_status_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "stage_scope"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "any"
        }
       },
       {
        "op": "is_not_null",
        "col": "stage_id"
       },
       {
        "op": "is_not_null",
        "col": "boundary_status_id"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published version of the process this grant belongs to. A loan pins its version at creation, so editing the matrix never re-shapes a loan already in flight.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "The role, when the subject is a role. Base, derived or external — the resolver treats all three the same once it knows they apply.",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_user_id_fkey",
     "sql": "FOREIGN KEY (user_id) REFERENCES users (id)  [derived from the column]",
     "note": "A named person, when the rule really is about a person — a principal sends the Final Approval request to Fortress.",
     "enforced": true,
     "columns": [
      "user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_resource_id_fkey",
     "sql": "FOREIGN KEY (resource_id) REFERENCES permission_resources (id)  [derived from the column]",
     "note": "What the grant is about. Write it against a surface and it covers every tab, group and field beneath; write it against one field and it covers only that.",
     "enforced": true,
     "columns": [
      "resource_id"
     ],
     "refTable": "permission_resources",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_action_id_fkey",
     "sql": "FOREIGN KEY (action_id) REFERENCES permission_actions (id)  [derived from the column]",
     "note": "The verb, for action grants. Empty for field grants.",
     "enforced": true,
     "columns": [
      "action_id"
     ],
     "refTable": "permission_actions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Empty means every stage.",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_status_id_fkey",
     "sql": "FOREIGN KEY (status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "Empty means every status in the stage.",
     "enforced": true,
     "columns": [
      "status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_boundary_status_id_fkey",
     "sql": "FOREIGN KEY (boundary_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "The status that opens a \"from\" window or closes an \"until\" one.",
     "enforced": true,
     "columns": [
      "boundary_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "The attribute half. Empty means the grant applies to every loan this role touches.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who wrote it.",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grants_updated_by_fkey",
     "sql": "FOREIGN KEY (updated_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who changed it.",
     "enforced": true,
     "columns": [
      "updated_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Buy Rate is one row, not seven: (v1, 'field', subject 'role' → credit, resource → field:buy_rate which is sealed, effect 'read', reason 'Dan: only Credit can see it. Nobody else, including Management.'). Because the resource is sealed, every other role — Admin and Management included — falls through to the resource's default_effect of hidden without a single deny row being written. Dan's handover is a pair: (credit, surface:sponsor_project_loan…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "role_id",
    "user_id",
    "resource_id",
    "action_id",
    "stage_id",
    "status_id",
    "boundary_status_id",
    "condition_id",
    "created_by",
    "updated_by"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "user_roles",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "Who holds which role, for how long, and whether the grant is limited to one workflow or one capital partner — a person can hold several, and a retired grant is closed rather than removed.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier. Added; the old composite primary key cannot carry a time window."
    },
    {
     "name": "user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who."
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Which role."
    },
    {
     "name": "role_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Always 'base'. It is stored so the composite foreign key can refuse a derived or external role declaratively — nobody is ever granted \"the loan officer on this loan\"."
    },
    {
     "name": "scope_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "global, workflow or capital_partner. A reviewer may hold Third-Party Review for Fortress deals only."
    },
    {
     "name": "scope_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Which workflow or which capital partner, when the scope is narrower than global."
    },
    {
     "name": "starts_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "From when."
    },
    {
     "name": "ends_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Until when — empty while open."
    },
    {
     "name": "granted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the grant was made."
    },
    {
     "name": "granted_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who granted it."
    },
    {
     "name": "revoked_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was withdrawn. The row stays so the history of who could do what, when, survives."
    },
    {
     "name": "revoked_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who withdrew it."
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why this person holds this role."
    }
   ],
   "constraints": [
    {
     "kind": "foreign_key",
     "name": "user_roles_role_id_role_kind_fkey",
     "sql": "FK (role_id, role_kind) REFERENCES roles (id, role_kind) with CHECK (role_kind = 'base') — a derived or external role cannot be granted to a person, and the database says so rather than the…",
     "note": "a derived or external role cannot be granted to a person, and the database says so rather than the…",
     "enforced": true,
     "columns": [
      "role_id",
      "role_kind"
     ],
     "refTable": "roles",
     "refColumns": [
      "id",
      "role_kind"
     ],
     "composite": true
    },
    {
     "kind": "check",
     "name": "user_roles_scope_kind_check",
     "sql": "CHECK (scope_kind IN ('global','workflow','capital_partner'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "scope_kind",
      "values": [
       "global",
       "workflow",
       "capital_partner"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "user_roles_check",
     "sql": "CHECK ((scope_kind = 'global') = (scope_id IS NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "scope_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "global"
       }
      },
      "right": {
       "op": "is_null",
       "col": "scope_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "user_roles_check1",
     "sql": "CHECK (ends_at IS NULL OR ends_at > starts_at)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "ends_at"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "ends_at"
        },
        "cmp": ">",
        "right": {
         "e": "col",
         "col": "starts_at"
        }
       }
      ]
     }
    },
    {
     "kind": "unique",
     "name": "user_roles_user_id_role_id_scope_kind_scope_id_key",
     "sql": "UNIQUE INDEX on (user_id, role_id, scope_kind, COALESCE(scope_id,'00000000-…')) WHERE revoked_at IS NULL",
     "note": "",
     "enforced": true,
     "columns": [
      "user_id",
      "role_id",
      "scope_kind",
      "scope_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": true,
     "where": {
      "op": "is_null",
      "col": "revoked_at"
     }
    },
    {
     "kind": "foreign_key",
     "name": "user_roles_user_id_fkey",
     "sql": "FOREIGN KEY (user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Who.",
     "enforced": true,
     "columns": [
      "user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "user_roles_granted_by_fkey",
     "sql": "FOREIGN KEY (granted_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who granted it.",
     "enforced": true,
     "columns": [
      "granted_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "user_roles_revoked_by_fkey",
     "sql": "FOREIGN KEY (revoked_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who withdrew it.",
     "enforced": true,
     "columns": [
      "revoked_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Marcus holds two: (marcus, management, global) and (marcus, internal_pre_approval_reviewer, global) — the record is explicit that a person can hold more than one role, and the resolver unions their grants rather than picking the senior one.",
   "existing": "user_roles",
   "indexes": [
    "user_id",
    "role_id",
    "granted_by",
    "revoked_by"
   ],
   "triggers": []
  },
  {
   "name": "delegations",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "Cover-for-me: one person acting in another's role for a bounded period, with the override rights deliberately left behind unless someone says otherwise.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "from_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who is away."
    },
    {
     "name": "to_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who covers."
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Which of the absent person's roles is being covered — not all of them by default."
    },
    {
     "name": "scope_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "global, workflow, capital_partner or loan. Covering one deal is not covering the desk."
    },
    {
     "name": "scope_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Which workflow, partner or loan."
    },
    {
     "name": "starts_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "From."
    },
    {
     "name": "ends_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "To. Required — a cover-for-me with no end is a standing grant wearing a disguise."
    },
    {
     "name": "period",
     "type": "tstzrange",
     "key": "",
     "ref": "",
     "note": "The window as a range, generated from starts_at and ends_at so the database can refuse two overlapping delegations of the same role to the same person."
    },
    {
     "name": "includes_overrides",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Off by default. Covering for Management does not hand over the No Fly override unless someone deliberately says it does."
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — required."
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who arranged it."
    },
    {
     "name": "revoked_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Ended early."
    },
    {
     "name": "revoked_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who ended it."
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "delegations_check",
     "sql": "CHECK (from_user_id <> to_user_id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "from_user_id"
      },
      "cmp": "<>",
      "right": {
       "e": "col",
       "col": "to_user_id"
      }
     }
    },
    {
     "kind": "check",
     "name": "delegations_check1",
     "sql": "CHECK (ends_at > starts_at)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "ends_at"
      },
      "cmp": ">",
      "right": {
       "e": "col",
       "col": "starts_at"
      }
     }
    },
    {
     "kind": "check",
     "name": "delegations_check2",
     "sql": "CHECK (ends_at - starts_at <= interval '90 days')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "minus",
       "left": {
        "e": "col",
        "col": "ends_at"
       },
       "right": {
        "e": "col",
        "col": "starts_at"
       }
      },
      "cmp": "<=",
      "right": {
       "e": "interval",
       "ms": 7776000000
      }
     }
    },
    {
     "kind": "check",
     "name": "delegations_reason_check",
     "sql": "CHECK (length(coalesce(reason,'')) > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "length",
       "args": [
        {
         "e": "call",
         "fn": "coalesce",
         "args": [
          {
           "e": "col",
           "col": "reason"
          },
          {
           "e": "lit",
           "value": ""
          }
         ]
        }
       ]
      },
      "cmp": ">",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "note",
     "name": "delegations_note",
     "sql": "period is GENERATED ALWAYS AS tstzrange(starts_at, ends_at, '[)') STORED",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "delegations_from_user_id_fkey",
     "sql": "FOREIGN KEY (from_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Who is away.",
     "enforced": true,
     "columns": [
      "from_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "delegations_to_user_id_fkey",
     "sql": "FOREIGN KEY (to_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Who covers.",
     "enforced": true,
     "columns": [
      "to_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "delegations_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Which of the absent person's roles is being covered — not all of them by default.",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "delegations_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who arranged it.",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "delegations_revoked_by_fkey",
     "sql": "FOREIGN KEY (revoked_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who ended it.",
     "enforced": true,
     "columns": [
      "revoked_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Sofia is on leave for a week, so ('sofia' → 'anna', role client_management, scope_kind 'global', 6 Oct to 13 Oct, includes_overrides false, reason 'Sofia annual leave — Anna covers her book'). Anna gains every Client Management grant for those seven days, including clearing findings, and gains nothing that is marked as an override.",
   "existing": "delegations",
   "indexes": [
    "from_user_id",
    "to_user_id",
    "role_id",
    "created_by",
    "revoked_by"
   ],
   "triggers": []
  },
  {
   "name": "portal_links",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "An outside party's personal link — one per guarantor, and the same mechanism for a third-party reviewer — carrying the external role the token asserts and the party whose items it may see.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "loan_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_parties",
     "note": "The guarantor, or the reviewer, on this loan."
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "The external role this token asserts — guarantor_portal, third_party_reviewer. Added: today a link implies its permissions; this makes them a row like everyone else's."
    },
    {
     "name": "role_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Always 'external'. Stored so the composite foreign key refuses a staff role being attached to a passwordless link."
    },
    {
     "name": "scope_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "Whose items this link may see. Maria's link scopes to Maria; it never widens to Tom."
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version whose grants this link resolves against, pinned from the loan."
    },
    {
     "name": "token_hash",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "The link token, hashed. The plain token is only ever in the email."
    },
    {
     "name": "issued_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was issued."
    },
    {
     "name": "expires_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it stops working."
    },
    {
     "name": "revoked_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was withdrawn."
    },
    {
     "name": "revoked_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who withdrew it."
    },
    {
     "name": "revoked_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why."
    },
    {
     "name": "last_used_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Last seen."
    },
    {
     "name": "use_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many times."
    }
   ],
   "constraints": [
    {
     "kind": "foreign_key",
     "name": "portal_links_role_id_role_kind_fkey",
     "sql": "FK (role_id, role_kind) REFERENCES roles (id, role_kind) with CHECK (role_kind = 'external')",
     "note": "",
     "enforced": true,
     "columns": [
      "role_id",
      "role_kind"
     ],
     "refTable": "roles",
     "refColumns": [
      "id",
      "role_kind"
     ],
     "composite": true
    },
    {
     "kind": "check",
     "name": "portal_links_check",
     "sql": "CHECK (expires_at IS NULL OR expires_at > issued_at)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "expires_at"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "expires_at"
        },
        "cmp": ">",
        "right": {
         "e": "col",
         "col": "issued_at"
        }
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "portal_links_note",
     "sql": "EXTENSION of the existing table: role_id, role_kind, scope_party_id, workflow_version_id, revoked_by and revoked_reason are added",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "portal_links_loan_party_id_fkey",
     "sql": "FOREIGN KEY (loan_party_id) REFERENCES loan_parties (id)  [derived from the column]",
     "note": "The guarantor, or the reviewer, on this loan.",
     "enforced": true,
     "columns": [
      "loan_party_id"
     ],
     "refTable": "loan_parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "portal_links_scope_party_id_fkey",
     "sql": "FOREIGN KEY (scope_party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "Whose items this link may see. Maria's link scopes to Maria; it never widens to Tom.",
     "enforced": true,
     "columns": [
      "scope_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "portal_links_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version whose grants this link resolves against, pinned from the loan.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "portal_links_revoked_by_fkey",
     "sql": "FOREIGN KEY (revoked_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who withdrew it.",
     "enforced": true,
     "columns": [
      "revoked_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Maria's link on loan 2026-114: role_id → guarantor_portal, scope_party_id → Maria, expires in 90 days. She resolves to exactly one external role, and the only grants that role holds are on portal_view resources, conditioned on own_portal_items and borrower_visible. There is no path from that token to an internal review state, because no grant exists that would produce one.",
   "existing": "portal_links",
   "indexes": [
    "loan_party_id",
    "role_id",
    "scope_party_id",
    "workflow_version_id",
    "revoked_by"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "loan_policy_attributes",
   "area": "rbac",
   "kind": "runtime",
   "relation": "view",
   "purpose": "The short, fixed list of facts about a loan that the permission engine is allowed to look at — the contract the system design calls out by name, so a condition can never quietly start reading something nobody tested.",
   "columns": [
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "pk",
     "ref": "loans",
     "note": "The loan."
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version of the process this loan was created under and is judged by."
    },
    {
     "name": "lo_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The Loan Officer currently in the seat — the open row in loan_assignments, not any historical one."
    },
    {
     "name": "cm_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The Client Manager currently in the seat."
    },
    {
     "name": "credit_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The Credit seat."
    },
    {
     "name": "closing_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The Closing seat."
    },
    {
     "name": "queue_user_ids",
     "type": "uuid[]",
     "key": "",
     "ref": "",
     "note": "Who has this loan in their queue right now — what \"queue only\" resolves against."
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Where the loan is."
    },
    {
     "name": "stage_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The stage's machine name, so conditions read words rather than identifiers."
    },
    {
     "name": "stage_ordinal",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "Position in the chain, so \"has reached\" is a comparison rather than a list."
    },
    {
     "name": "status_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The status inside the stage."
    },
    {
     "name": "status_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The status's machine name."
    },
    {
     "name": "findings_open",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many findings are open. Zero is what lets a review be approved."
    },
    {
     "name": "no_fly_match",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Any guarantor matched a No Fly list."
    },
    {
     "name": "no_fly_override",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A match was overridden, with a reason, by someone allowed to."
    },
    {
     "name": "on_hold",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A hold is open. The stage and status underneath are unchanged."
    },
    {
     "name": "transaction_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Purchase, cash-out refi or no-cash-out refi — the permutation that scopes the escrow-contact condition in or out."
    },
    {
     "name": "capital_partner_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Fortress, SCIF or Churchill — which decides who may send the Final Approval request."
    },
    {
     "name": "investor_approved_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the capital partner approved. What \"approved only\" reads."
    },
    {
     "name": "released_to_client_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the Kick-off Email switched the borrower's view on."
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The loan's row version, so a decision and the write it authorised are about the same loan."
    }
   ],
   "constraints": [
    {
     "kind": "note",
     "name": "loan_policy_attributes_relation",
     "sql": "A VIEW over loans, loan_assignments (open rows only), findings, no_fly_matches, no_fly_overrides and loan_holds",
     "note": "",
     "enforced": false,
     "reason": "a view, not a table — it has no rows of its own"
    },
    {
     "kind": "note",
     "name": "loan_policy_attributes_note",
     "sql": "Every column here must be referenced by at least one permission_conditions.reads_attributes entry, or it is dead weight; and every attribute a condition names must exist here, or publish…",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "note",
     "name": "loan_policy_attributes_note1",
     "sql": "No column may be added without a policy test that exercises it",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "loan_policy_attributes_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version of the process this loan was created under and is judged by.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "loan_id"
   ],
   "pkSource": "marked",
   "seedExample": "For Tom's loan 2026-114: lo_id → Priya, cm_id → Sofia, queue_user_ids {Marcus}, stage_key 'internal_review', findings_open 1, no_fly_match true, no_fly_override true, transaction_type 'purchase', capital_partner_id → Fortress. Those twenty-odd values are the whole of what the engine knows; every one of the five conditional rules in 13-system-design.md Part 3 is answerable from them, and nothing else is.",
   "existing": "",
   "indexes": [
    "workflow_version_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_policy_attributes",
   "area": "rbac",
   "kind": "runtime",
   "relation": "view",
   "purpose": "The same short contract for a Needs List item, so the borrower portal runs on the one engine rather than a second set of hand-written filters.",
   "columns": [
    {
     "name": "loan_requirement_id",
     "type": "uuid",
     "key": "pk",
     "ref": "loan_requirements",
     "note": "The item."
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "Its loan, so the loan's own attributes can be joined when a rule needs both."
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The guarantor this item belongs to, for per-guarantor items. Empty for loan-level items."
    },
    {
     "name": "requirement_type_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which catalogue item — credit_report, drivers_licence, operating_agreement."
    },
    {
     "name": "borrower_facing",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The borrower may see it at all."
    },
    {
     "name": "internal",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Spreo pulls it itself — credit report, background check, PACER, UCC, sponsor search, org chart, VOM, Payoff. Never leaves the building."
    },
    {
     "name": "locked_to_borrower",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Only the client may satisfy it; staff cannot upload on their behalf."
    },
    {
     "name": "released_to_client_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the Kick-off Email released this item. Before it, the portal shows the holding message and nothing else."
    },
    {
     "name": "submission_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Not received, or received."
    },
    {
     "name": "spreo_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The client manager's decision, if any."
    },
    {
     "name": "third_party_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Setpoint's or the offshore team's decision, if any."
    },
    {
     "name": "underwriter_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Set only when the underwriter asked for something on this item."
    },
    {
     "name": "settled",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether it has left the outstanding list — third-party approval for most items, Spreo's decision for internal and information items."
    }
   ],
   "constraints": [
    {
     "kind": "note",
     "name": "requirement_policy_attributes_relation",
     "sql": "A VIEW over loan_requirements and requirement_types",
     "note": "",
     "enforced": false,
     "reason": "a view, not a table — it has no rows of its own"
    },
    {
     "kind": "note",
     "name": "requirement_policy_attributes_note",
     "sql": "The three internal review states are present here because conditions need them; they are never present in any grant whose subject resolves to a party, and a policy test asserts that",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "requirement_policy_attributes_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "Its loan, so the loan's own attributes can be joined when a rule needs both.",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "loan_requirement_id"
   ],
   "pkSource": "marked",
   "seedExample": "Maria's driver's licence on loan 2026-114: party_id → Maria, borrower_facing true, internal false, released_to_client_at set by the Kick-off. Tom's credit report on the same loan: internal true, borrower_facing false — and because the only grant Maria's external role holds is conditioned on own_portal_items AND borrower_visible, that row is not in her result set and posting its id returns 404 rather than 403.",
   "existing": "",
   "indexes": [
    "loan_id"
   ],
   "triggers": []
  },
  {
   "name": "effective_permissions",
   "area": "rbac",
   "kind": "runtime",
   "relation": "materialized_view",
   "purpose": "The answer already worked out — for each role, at each stage and status, on each thing — so a screen renders without walking the tree, and only the handful of conditions that genuinely depend on the loan are left to evaluate.",
   "columns": [
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published version this row belongs to."
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "The role, including derived and external roles."
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The stage."
    },
    {
     "name": "status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "The status."
    },
    {
     "name": "resource_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_resources",
     "note": "The thing."
    },
    {
     "name": "resource_path",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Its ancestry, carried along so a whole tab can be fetched with one prefix scan."
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "field, action, transition, template and the rest."
    },
    {
     "name": "action_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_actions",
     "note": "The verb, for action rows."
    },
    {
     "name": "effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The resolved answer: hidden, read, edit, required, allow or deny."
    },
    {
     "name": "effect_rank",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "The same as a number."
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The residual condition, if any. Empty means the answer is final without looking at the loan."
    },
    {
     "name": "row_scope",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The condition also belongs in the list query's WHERE clause."
    },
    {
     "name": "refusal_code",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "What to return when this refuses — 403, 404 or 409."
    },
    {
     "name": "refusal_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What to say. Never a generic denial."
    },
    {
     "name": "decided_by_grant_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_grants",
     "note": "Which authored row produced this answer — so \"why can I not see this\" is answerable in one query."
    },
    {
     "name": "decided_at_depth",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "How far down the tree the winning grant sat. Useful for spotting a field rule that was meant to be a group rule."
    }
   ],
   "constraints": [
    {
     "kind": "note",
     "name": "effective_permissions_relation",
     "sql": "A MATERIALIZED VIEW, refreshed inside the transaction that publishes a workflow version and at no other time — never on a request path",
     "note": "never on a request path",
     "enforced": false,
     "reason": "a view, not a table — it has no rows of its own"
    },
    {
     "kind": "unique",
     "name": "effective_permissions_workflow_version_id_role_id_stage_id_status_id_resource_id_action_id_key",
     "sql": "UNIQUE INDEX on (workflow_version_id, role_id, stage_id, status_id, resource_id, COALESCE(action_id,'00000000-…')) so REFRESH MATERIALIZED VIEW CONCURRENTLY is possible and a publish does…",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "role_id",
      "stage_id",
      "status_id",
      "resource_id",
      "action_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "note",
     "name": "effective_permissions_note",
     "sql": "A publish that would produce a row with effect 'edit' or 'allow' on a resource marked is_sensitive, for a role with no explicit grant, is refused — the expansion is where an over-broad…",
     "note": "the expansion is where an over-broad…",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published version this row belongs to.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "The role, including derived and external roles.",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The stage.",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_status_id_fkey",
     "sql": "FOREIGN KEY (status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "The status.",
     "enforced": true,
     "columns": [
      "status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_resource_id_fkey",
     "sql": "FOREIGN KEY (resource_id) REFERENCES permission_resources (id)  [derived from the column]",
     "note": "The thing.",
     "enforced": true,
     "columns": [
      "resource_id"
     ],
     "refTable": "permission_resources",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_action_id_fkey",
     "sql": "FOREIGN KEY (action_id) REFERENCES permission_actions (id)  [derived from the column]",
     "note": "The verb, for action rows.",
     "enforced": true,
     "columns": [
      "action_id"
     ],
     "refTable": "permission_actions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "The residual condition, if any. Empty means the answer is final without looking at the loan.",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "effective_permissions_decided_by_grant_id_fkey",
     "sql": "FOREIGN KEY (decided_by_grant_id) REFERENCES permission_grants (id)  [derived from the column]",
     "note": "Which authored row produced this answer — so \"why can I not see this\" is answerable in one query.",
     "enforced": true,
     "columns": [
      "decided_by_grant_id"
     ],
     "refTable": "permission_grants",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "workflow_version_id",
    "role_id",
    "stage_id",
    "status_id",
    "resource_id",
    "action_id"
   ],
   "pkSource": "unique",
   "seedExample": "About eighty authored grants expand here to roughly 7 roles × 6 stages × 200 fields plus the action and template rows — call it fifteen thousand rows, which is nothing for PostgreSQL and is the whole point: the authoring surface stays small enough for Dan to fill in, and the read stays one index scan. The Buy Rate expansion is the one to look at: one row for Credit with effect 'read', and six rows — Loan Officer, Client Management, Third-Party Review…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "role_id",
    "stage_id",
    "status_id",
    "resource_id",
    "action_id",
    "condition_id",
    "decided_by_grant_id"
   ],
   "triggers": []
  },
  {
   "name": "permission_grant_revisions",
   "area": "rbac",
   "kind": "audit",
   "relation": "table",
   "purpose": "Every change anyone ever made to the matrix — what it was, what it became, who did it, why, and whether the policy tests passed before it went live.",
   "columns": [
    {
     "name": "id",
     "type": "bigint",
     "key": "pk",
     "ref": "",
     "note": "Sequence."
    },
    {
     "name": "grant_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_grants",
     "note": "Which rule changed."
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which version it landed in."
    },
    {
     "name": "change_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "created, amended, deactivated, published or rolled_back."
    },
    {
     "name": "before",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The row as it was."
    },
    {
     "name": "after",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The row as it became."
    },
    {
     "name": "actor_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who."
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — required. A permission change with no stated reason is refused, because this table is what a capital partner is shown when they ask who could see what."
    },
    {
     "name": "occurred_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When."
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties this to the request that caused it and to the matching events row."
    },
    {
     "name": "test_run_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Which policy-test run gated this publish."
    },
    {
     "name": "tests_passed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether every must-pass test passed. A publish with false here cannot exist — the transaction rolls back."
    }
   ],
   "constraints": [
    {
     "kind": "trigger",
     "name": "permission_grant_revisions_append_only",
     "sql": "Append-only: UPDATE and DELETE are revoked from the application role and refused by a trigger, the same treatment events gets",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "check",
     "name": "permission_grant_revisions_reason_check",
     "sql": "CHECK (length(coalesce(reason,'')) > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "length",
       "args": [
        {
         "e": "call",
         "fn": "coalesce",
         "args": [
          {
           "e": "col",
           "col": "reason"
          },
          {
           "e": "lit",
           "value": ""
          }
         ]
        }
       ]
      },
      "cmp": ">",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "check",
     "name": "permission_grant_revisions_change_kind_check",
     "sql": "CHECK (change_kind IN ('created','amended','deactivated','published','rolled_back'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "change_kind",
      "values": [
       "created",
       "amended",
       "deactivated",
       "published",
       "rolled_back"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permission_grant_revisions_check",
     "sql": "CHECK (change_kind <> 'published' OR tests_passed)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "change_kind"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "published"
        }
       },
       {
        "op": "bool_col",
        "col": "tests_passed",
        "negated": false
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "permission_grant_revisions_note",
     "sql": "FK to permission_grants ON DELETE RESTRICT — grants are deactivated, never removed, so the history never dangles",
     "note": "grants are deactivated, never removed, so the history never dangles",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "permission_grant_revisions_grant_id_fkey",
     "sql": "FOREIGN KEY (grant_id) REFERENCES permission_grants (id)  [derived from the column]",
     "note": "Which rule changed.",
     "enforced": true,
     "columns": [
      "grant_id"
     ],
     "refTable": "permission_grants",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grant_revisions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which version it landed in.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_grant_revisions_actor_user_id_fkey",
     "sql": "FOREIGN KEY (actor_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Who.",
     "enforced": true,
     "columns": [
      "actor_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "When Dan finally fills in the view/update columns for the 139 confirmed fields, that is not one migration — it is a draft workflow version, a run of rows here with change_kind 'created' and a reason naming his sheet and its date, one publish row carrying the test run, and a rollback path that is another publish rather than an edit.",
   "existing": "",
   "indexes": [
    "grant_id",
    "workflow_version_id",
    "actor_user_id"
   ],
   "triggers": [
    "append_only"
   ]
  },
  {
   "name": "permission_decisions",
   "area": "rbac",
   "kind": "audit",
   "relation": "table",
   "purpose": "Why a particular request was refused — which roles the person actually resolved to, which rule decided it, and which condition was false — kept so \"it says I can't and I don't know why\" is answerable without a developer.",
   "columns": [
    {
     "name": "id",
     "type": "bigint",
     "key": "pk",
     "ref": "",
     "note": "Sequence."
    },
    {
     "name": "occurred_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When."
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The request, so this lines up with the events row and the outbox row it did or did not produce."
    },
    {
     "name": "actor_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "user, party or system."
    },
    {
     "name": "actor_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The staff member, when there is one."
    },
    {
     "name": "actor_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "The outside party, when a portal link was used."
    },
    {
     "name": "on_behalf_of_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "The capital partner whose decision a client manager is recording. The actor and the party are different people and the record must say so."
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "Which loan."
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which matrix was in force."
    },
    {
     "name": "resource_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_resources",
     "note": "What they reached for."
    },
    {
     "name": "action_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_actions",
     "note": "What they tried to do."
    },
    {
     "name": "effective_role_keys",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "The roles they actually resolved to on this loan, base plus inherited plus derived plus delegated. This is the single most useful column when someone insists they should have access."
    },
    {
     "name": "decision",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the engine answered."
    },
    {
     "name": "decided_by_grant_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permission_grants",
     "note": "Which rule won."
    },
    {
     "name": "refusal_code",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "403, 404 or 409."
    },
    {
     "name": "refusal_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What they were told."
    },
    {
     "name": "condition_results",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Each condition that was evaluated and whether it was true — so a refusal names the one that failed rather than the set."
    },
    {
     "name": "override_used",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "An override grant carried this."
    },
    {
     "name": "override_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The reason they gave."
    },
    {
     "name": "sampled",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "This row is a sample of a successful decision rather than a refusal."
    }
   ],
   "constraints": [
    {
     "kind": "trigger",
     "name": "permission_decisions_append_only",
     "sql": "Append-only, like events",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "check",
     "name": "permission_decisions_check",
     "sql": "CHECK (NOT override_used OR length(coalesce(override_reason,'')) > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "override_used",
         "negated": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "call",
         "fn": "length",
         "args": [
          {
           "e": "call",
           "fn": "coalesce",
           "args": [
            {
             "e": "col",
             "col": "override_reason"
            },
            {
             "e": "lit",
             "value": ""
            }
           ]
          }
         ]
        },
        "cmp": ">",
        "right": {
         "e": "lit",
         "value": 0
        }
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "permission_decisions_note",
     "sql": "Retention: refusals and override uses are kept for the life of the loan; successful decisions are sampled at one in a hundred and pruned at ninety days. This table explains refusals —…",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_actor_user_id_fkey",
     "sql": "FOREIGN KEY (actor_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "The staff member, when there is one.",
     "enforced": true,
     "columns": [
      "actor_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_actor_party_id_fkey",
     "sql": "FOREIGN KEY (actor_party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "The outside party, when a portal link was used.",
     "enforced": true,
     "columns": [
      "actor_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_on_behalf_of_party_id_fkey",
     "sql": "FOREIGN KEY (on_behalf_of_party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "The capital partner whose decision a client manager is recording. The actor and the party are different people and the record must say so.",
     "enforced": true,
     "columns": [
      "on_behalf_of_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "Which loan.",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which matrix was in force.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_resource_id_fkey",
     "sql": "FOREIGN KEY (resource_id) REFERENCES permission_resources (id)  [derived from the column]",
     "note": "What they reached for.",
     "enforced": true,
     "columns": [
      "resource_id"
     ],
     "refTable": "permission_resources",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_action_id_fkey",
     "sql": "FOREIGN KEY (action_id) REFERENCES permission_actions (id)  [derived from the column]",
     "note": "What they tried to do.",
     "enforced": true,
     "columns": [
      "action_id"
     ],
     "refTable": "permission_actions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permission_decisions_decided_by_grant_id_fkey",
     "sql": "FOREIGN KEY (decided_by_grant_id) REFERENCES permission_grants (id)  [derived from the column]",
     "note": "Which rule won.",
     "enforced": true,
     "columns": [
      "decided_by_grant_id"
     ],
     "refTable": "permission_grants",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Sofia presses Remove on a Needs List item: decision 'deny', effective_role_keys {client_management, assigned_cm}, decided_by_grant_id empty because nothing granted it, refusal_code 403, refusal_message 'Only Credit can remove an item. Ask Credit by email.' The screen reads that row and offers the request_item_removal template, which is what Dan asked for — no button, and no dead end either.",
   "existing": "",
   "indexes": [
    "actor_user_id",
    "actor_party_id",
    "on_behalf_of_party_id",
    "loan_id",
    "workflow_version_id",
    "resource_id",
    "action_id",
    "decided_by_grant_id"
   ],
   "triggers": [
    "append_only"
   ]
  },
  {
   "name": "permission_policy_tests",
   "area": "rbac",
   "kind": "config",
   "relation": "table",
   "purpose": "The assertions that gate a publish — \"a client manager cannot remove a Needs List item\", \"nothing approves while a finding is open\" — written as rows so they are the client's rules rather than a developer's memory.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier."
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which workflow's rules this tests. Tests belong to the workflow, not to a version, so a new version must satisfy the old promises."
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name: cm_cannot_remove_item, no_approve_with_open_finding, buy_rate_credit_only, maria_never_sees_toms_items."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The rule in the client's words."
    },
    {
     "name": "principal_role_keys",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Which roles the fixture person holds — several, when the test is about a person accumulating access from two roles."
    },
    {
     "name": "principal_ref",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who they are to the fixture loan: lo_of_loan, cm_of_loan, in_queue, stranger, guarantor_1, guarantor_2."
    },
    {
     "name": "loan_fixture",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "A literal loan_policy_attributes row — the exact loan the test describes."
    },
    {
     "name": "resource_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What they reach for."
    },
    {
     "name": "action_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What they try to do, for action tests."
    },
    {
     "name": "expect_effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What must come back."
    },
    {
     "name": "expect_refusal_code",
     "type": "smallint",
     "key": "",
     "ref": "",
     "note": "Which code must come back when it refuses — 403, 404 and 409 mean different things and a test that accepts any of them tests nothing."
    },
    {
     "name": "must_pass",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A publish is refused if this fails. Off only for a test written ahead of the rule it describes."
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired tests keep their history."
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which decision, transcript line or matrix cell it encodes."
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "permission_policy_tests_workflow_id_key_key",
     "sql": "UNIQUE (workflow_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "note",
     "name": "permission_policy_tests_note",
     "sql": "Publish procedure: a workflow version cannot move to state 'published' unless every active must_pass test for that workflow passed in the run recorded on the publish revision",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "note",
     "name": "permission_policy_tests_note1",
     "sql": "A permission_resource marked is_sensitive with no test naming it blocks publish — the sealed-resource rule is powerful enough that it must not be trusted to a review",
     "note": "the sealed-resource rule is powerful enough that it must not be trusted to a review",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "permission_policy_tests_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Which workflow's rules this tests. Tests belong to the workflow, not to a version, so a new version must satisfy the old promises.",
     "enforced": true,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'buy_rate_credit_only': principal_role_keys {management, admin}, principal_ref 'stranger', loan_fixture any, resource_key 'field:buy_rate', expect_effect 'hidden', must_pass true, source_note 'Dan: nobody else, including Management.' And its opposite, key 'buy_rate_credit_reads', principal_role_keys {credit}, expect_effect 'read'. And the accumulation test that the record's own bug demands — key 'reviewer_cannot_change_note_rate', principal_role_keys…",
   "existing": "",
   "indexes": [
    "workflow_id"
   ],
   "triggers": []
  },
  {
   "name": "condition_variables",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "The complete list of things a rule is allowed to ask about — every loan field, every related-row count, the current user and stage, and today's date — so a rule can never reach data nobody approved.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "What a rule writer types: loan.transaction_type, appraisal.status, loan.guarantors, current_user.roles, today"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — Dan's words: 'Transaction Type', 'Appraisal Status', 'Track Record'"
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "field (a column on the loan) · related_field (a column on one related row, such as the appraisal order) · aggregate (a collection: guarantors, findings, No Fly matches) · permutation (a dial value) ·…"
    },
    {
     "name": "data_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "text · number · money · date · timestamp · boolean · ladder (an ordered status list) · text_array · collection — decides which operators are legal"
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The field this variable is; set for field and related_field. This foreign key is why a renamed field cannot silently break a gate"
    },
    {
     "name": "permutation_value_set_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "For a dial: which dimension's value list a literal must be drawn from"
    },
    {
     "name": "source_entity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For an aggregate: which child table it counts — findings, loan_parties, no_fly_matches, loan_requirements, vendor_orders"
    },
    {
     "name": "source_join",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The column on that table that points back at the loan — always loan_id today"
    },
    {
     "name": "source_filter",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "A fixed, reviewed filter the resolver always applies, e.g. {\"kind\":\"appraisal\"} or {\"role\":\"guarantor\"}. Written by an engineer, never typed by a rule author — this is what keeps arbitrary queries out"
    },
    {
     "name": "ladder_id",
     "type": "uuid",
     "key": "fk",
     "ref": "option_sets",
     "note": "For a ladder: which ordered list gives 'Paid' its position, so 'at least Paid' means something"
    },
    {
     "name": "allowed_values",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "The closed list a literal must come from — saving transaction_type = 'purchsae' fails here rather than at 3am"
    },
    {
     "name": "row_cap",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The most child rows the resolver will ever load for this variable. Bounded evaluation, not a hope"
    },
    {
     "name": "is_sensitive",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Buy Rate, SSN, the credit-risk block: a rule may test the value but it is redacted from evaluation snapshots and can never appear in a failure message"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired variables stay so old conditions still read"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this came from — Jon's field register row, Dan's document"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "condition_variables_key_key",
     "sql": "UNIQUE (key)",
     "note": "",
     "enforced": true,
     "columns": [
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "condition_variables_kind_check",
     "sql": "CHECK (kind IN ('field','related_field','aggregate','permutation','context','derived'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "field",
       "related_field",
       "aggregate",
       "permutation",
       "context",
       "derived"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "condition_variables_data_type_check",
     "sql": "CHECK (data_type IN ('text','number','money','date','timestamp','boolean','ladder','text_array','collection'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "data_type",
      "values": [
       "text",
       "number",
       "money",
       "date",
       "timestamp",
       "boolean",
       "ladder",
       "text_array",
       "collection"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "condition_variables_check",
     "sql": "CHECK (kind NOT IN ('field','related_field') OR field_definition_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "in",
        "col": "kind",
        "values": [
         "field",
         "related_field"
        ],
        "negated": true
       },
       {
        "op": "is_not_null",
        "col": "field_definition_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "condition_variables_check1",
     "sql": "CHECK (kind <> 'aggregate' OR (source_entity IS NOT NULL AND source_join IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "kind"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "aggregate"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "source_entity"
         },
         {
          "op": "is_not_null",
          "col": "source_join"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "condition_variables_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The field this variable is; set for field and related_field. This foreign key is why a renamed field cannot silently break a gate",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_variables_permutation_value_set_id_fkey",
     "sql": "FOREIGN KEY (permutation_value_set_id) REFERENCES permutation_dimensions (id)  [derived from the column]",
     "note": "For a dial: which dimension's value list a literal must be drawn from",
     "enforced": true,
     "columns": [
      "permutation_value_set_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_variables_ladder_id_fkey",
     "sql": "FOREIGN KEY (ladder_id) REFERENCES option_sets (id)  [derived from the column]",
     "note": "For a ladder: which ordered list gives 'Paid' its position, so 'at least Paid' means something",
     "enforced": true,
     "columns": [
      "ladder_id"
     ],
     "refTable": "option_sets",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'appraisal.status', label 'Appraisal Status', kind 'related_field', data_type 'ladder', field_definition_id → vendor_orders.status, source_filter '{\"kind\":\"appraisal\"}', ladder_id → the eight-value appraisal ladder (Requested · Invoice Sent · Paid · Received · Under Review · Challenged · Approved Pending Budget · Final), row_cap 1, source_note 'Dan 2026-07-31, Pre-Processing §4.a.1'.",
   "existing": "",
   "indexes": [
    "field_definition_id",
    "permutation_value_set_id",
    "ladder_id"
   ],
   "triggers": []
  },
  {
   "name": "conditions",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "A named, reusable question about a loan — 'the gate into Processing', 'no finding is open', 'this is a refinance' — written once and pointed at by every gate, field rule, needs rule, email trigger and report filter that needs it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published version of the process this condition belongs to. An in-flight loan keeps the version it started under, so a gate cannot change beneath it"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "processing_gate · no_open_findings · no_fly_clear · is_refinance · guc_mid_construction — unique within a workflow version"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — 'The gate into Processing'"
    },
    {
     "name": "purpose",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "One plain-English sentence for the admin studio and for the client review document"
    },
    {
     "name": "root_node_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_nodes",
     "note": "The top of the tree — normally an 'all of' or 'any of' node"
    },
    {
     "name": "compiled_ast",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The whole tree flattened into one JSON document, rebuilt by a trigger whenever a node changes. Evaluation reads this and never walks the node rows"
    },
    {
     "name": "ast_hash",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A fingerprint of the compiled tree, stamped onto every evaluation so a refusal can be explained against the exact wording that was live"
    },
    {
     "name": "default_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the refusal says when no node has something more specific"
    },
    {
     "name": "severity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "block (refuse the action) · warn (allow, but say so) · advisory (render a note only). Q-004 asks whether the Processing gate hard-blocks; this column is the answer without a release"
    },
    {
     "name": "is_system",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The four rules the client stated absolutely. Severity, deactivation and deletion are locked to Admin, need a reason, and are audited"
    },
    {
     "name": "validation_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "draft · valid · needs_revalidation · invalid. Only 'valid' may be attached to a gate"
    },
    {
     "name": "validation_errors",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What the save-time validator objected to, in plain words, so the studio can show it"
    },
    {
     "name": "validated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it last passed validation"
    },
    {
     "name": "max_nodes",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "A ceiling on tree size. A condition that needs two hundred nodes is a program, and belongs in code"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "We chose this because nobody said. The screen must show it as an assumption until it is confirmed"
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What we assumed and why"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired conditions stay so old evaluations still read"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Dan 2026-07-31: 'Loan goes to Processing once appraisal paid, escrow contact provided (if purchase)…'"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who wrote it"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it last changed — every change also lands in events"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "conditions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "conditions_severity_check",
     "sql": "CHECK (severity IN ('block','warn','advisory'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "severity",
      "values": [
       "block",
       "warn",
       "advisory"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "conditions_validation_state_check",
     "sql": "CHECK (validation_state IN ('draft','valid','needs_revalidation','invalid'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "validation_state",
      "values": [
       "draft",
       "valid",
       "needs_revalidation",
       "invalid"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "conditions_max_nodes_check",
     "sql": "CHECK (max_nodes BETWEEN 1 AND 256)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "and",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "max_nodes"
        },
        "cmp": ">=",
        "right": {
         "e": "lit",
         "value": 1
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "max_nodes"
        },
        "cmp": "<=",
        "right": {
         "e": "lit",
         "value": 256
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "conditions_check",
     "sql": "CHECK (NOT is_assumption OR assumption_note IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "is_assumption",
         "negated": false
        }
       },
       {
        "op": "is_not_null",
        "col": "assumption_note"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "conditions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published version of the process this condition belongs to. An in-flight loan keeps the version it started under, so a gate cannot change beneath it",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "conditions_root_node_id_fkey",
     "sql": "FOREIGN KEY (root_node_id) REFERENCES condition_nodes (id)  [derived from the column]",
     "note": "The top of the tree — normally an 'all of' or 'any of' node",
     "enforced": true,
     "columns": [
      "root_node_id"
     ],
     "refTable": "condition_nodes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "conditions_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who wrote it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'processing_gate', label 'The gate into Processing', severity 'block', is_system true, default_message 'This loan cannot move to Processing yet', source_note 'Dan 2026-07-31 + D-029', validation_state 'valid' — the four-condition gate whose failures name themselves one by one.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "root_node_id",
    "created_by"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "condition_nodes",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "The individual clauses a condition is built from — one row per 'all of', 'any of', comparison or count — each carrying the sentence the refusal should say if that clause is the one that fails.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier — this id is what an evaluation reports back as the reason"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The condition this clause belongs to"
    },
    {
     "name": "parent_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_nodes",
     "note": "The clause above it; empty for the root"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order clauses are shown and evaluated in — so the 409 lists the four Processing conditions in Dan's order"
    },
    {
     "name": "node_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "all · any · not · compare · count · exists · quantifier · condition_ref (reuse another named condition)"
    },
    {
     "name": "variable_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_variables",
     "note": "The thing being asked about"
    },
    {
     "name": "operator",
     "type": "text",
     "key": "fk",
     "ref": "",
     "note": "The comparison"
    },
    {
     "name": "value_json",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The literal it is compared against — \"purchase\", [\"cash_out_refi\",\"no_cash_out_refi\"], 0, true. Always a value, never a fragment of code"
    },
    {
     "name": "value_variable_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_variables",
     "note": "Compare against another variable instead of a literal — promised delivery against target delivery"
    },
    {
     "name": "scope_variable_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_variables",
     "note": "For a count, exists or quantifier: which collection — loan.guarantors, loan.findings, loan.no_fly_matches"
    },
    {
     "name": "quantifier",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "all · any · none — 'every guarantor authorization is signed' is a quantifier over guarantors"
    },
    {
     "name": "where_node_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_nodes",
     "note": "The test applied to each row of the collection — itself a node, so the filter uses the same language"
    },
    {
     "name": "ref_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "For condition_ref: the named condition being reused, so 'this is a refinance' is written once"
    },
    {
     "name": "negate",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Flip the result — kept as a flag so the studio can render 'not' without an extra node"
    },
    {
     "name": "fail_message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the refusal says when this clause is the one that failed, in the client's words: 'The appraisal is not paid'"
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A note for whoever edits this next"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "condition_nodes_condition_id_parent_id_ordinal_key",
     "sql": "UNIQUE (condition_id, parent_id, ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_id",
      "parent_id",
      "ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "condition_nodes_node_type_check",
     "sql": "CHECK (node_type IN ('all','any','not','compare','count','exists','quantifier','condition_ref'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "node_type",
      "values": [
       "all",
       "any",
       "not",
       "compare",
       "count",
       "exists",
       "quantifier",
       "condition_ref"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "condition_nodes_check",
     "sql": "CHECK (node_type <> 'compare' OR (variable_id IS NOT NULL AND operator IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "node_type"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "compare"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "variable_id"
         },
         {
          "op": "is_not_null",
          "col": "operator"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "condition_nodes_check1",
     "sql": "CHECK (node_type NOT IN ('count','exists','quantifier') OR scope_variable_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "in",
        "col": "node_type",
        "values": [
         "count",
         "exists",
         "quantifier"
        ],
        "negated": true
       },
       {
        "op": "is_not_null",
        "col": "scope_variable_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "condition_nodes_check2",
     "sql": "CHECK (node_type <> 'condition_ref' OR ref_condition_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "node_type"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "condition_ref"
        }
       },
       {
        "op": "is_not_null",
        "col": "ref_condition_id"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "The condition this clause belongs to",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_parent_id_fkey",
     "sql": "FOREIGN KEY (parent_id) REFERENCES condition_nodes (id)  [derived from the column]",
     "note": "The clause above it; empty for the root",
     "enforced": true,
     "columns": [
      "parent_id"
     ],
     "refTable": "condition_nodes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_variable_id_fkey",
     "sql": "FOREIGN KEY (variable_id) REFERENCES condition_variables (id)  [derived from the column]",
     "note": "The thing being asked about",
     "enforced": true,
     "columns": [
      "variable_id"
     ],
     "refTable": "condition_variables",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_operator_fkey",
     "sql": "FOREIGN KEY (operator) REFERENCES ? (id)  [derived from the column]",
     "note": "The comparison",
     "enforced": false,
     "reason": "the design marks this column as a foreign key but does not say what it references",
     "columns": [
      "operator"
     ],
     "refTable": "",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_value_variable_id_fkey",
     "sql": "FOREIGN KEY (value_variable_id) REFERENCES condition_variables (id)  [derived from the column]",
     "note": "Compare against another variable instead of a literal — promised delivery against target delivery",
     "enforced": true,
     "columns": [
      "value_variable_id"
     ],
     "refTable": "condition_variables",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_scope_variable_id_fkey",
     "sql": "FOREIGN KEY (scope_variable_id) REFERENCES condition_variables (id)  [derived from the column]",
     "note": "For a count, exists or quantifier: which collection — loan.guarantors, loan.findings, loan.no_fly_matches",
     "enforced": true,
     "columns": [
      "scope_variable_id"
     ],
     "refTable": "condition_variables",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_where_node_id_fkey",
     "sql": "FOREIGN KEY (where_node_id) REFERENCES condition_nodes (id)  [derived from the column]",
     "note": "The test applied to each row of the collection — itself a node, so the filter uses the same language",
     "enforced": true,
     "columns": [
      "where_node_id"
     ],
     "refTable": "condition_nodes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_nodes_ref_condition_id_fkey",
     "sql": "FOREIGN KEY (ref_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "For condition_ref: the named condition being reused, so 'this is a refinance' is written once",
     "enforced": true,
     "columns": [
      "ref_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Node 3 of processing_gate: node_type 'quantifier', quantifier 'all', scope_variable_id → loan.guarantors, where_node_id → a compare node (guarantor.authorization_status eq 'signed'), ordinal 30, fail_message 'Not every guarantor authorization is signed and received'. This is the clause that fans out over however many guarantors the loan has.",
   "existing": "",
   "indexes": [
    "condition_id",
    "parent_id",
    "variable_id",
    "operator",
    "value_variable_id",
    "scope_variable_id",
    "where_node_id",
    "ref_condition_id"
   ],
   "triggers": []
  },
  {
   "name": "condition_messages",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "The wording a failure is shown in, per audience — because staff, the borrower and a capital partner are told different things about the same fact, and the client has already changed that wording twice.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Set when this is the condition's overall message"
    },
    {
     "name": "condition_node_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_nodes",
     "note": "Set when this is one clause's message"
    },
    {
     "name": "audience",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "staff · borrower · broker · vendor · investor · third_party. Findings never go to the client; a borrower never learns where the file sits inside Spreo"
    },
    {
     "name": "message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The sentence itself — 'No escrow contact has been provided — purchase only'"
    },
    {
     "name": "guidance",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What to do instead, when the answer is a different path rather than a button: 'Ask Credit by email — there is deliberately no button'"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "We wrote this wording; the client has not confirmed it, and the screen says so"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "condition_messages_check",
     "sql": "CHECK ((condition_id IS NOT NULL) <> (condition_node_id IS NOT NULL)) — a message hangs on one or the other, never both",
     "note": "a message hangs on one or the other, never both",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "is_not_null",
       "col": "condition_id"
      },
      "right": {
       "op": "is_not_null",
       "col": "condition_node_id"
      },
      "negated": true
     }
    },
    {
     "kind": "check",
     "name": "condition_messages_audience_check",
     "sql": "CHECK (audience IN ('staff','borrower','broker','vendor','investor','third_party'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "audience",
      "values": [
       "staff",
       "borrower",
       "broker",
       "vendor",
       "investor",
       "third_party"
      ],
      "negated": false
     }
    },
    {
     "kind": "unique",
     "name": "condition_messages_condition_node_id_audience_key",
     "sql": "UNIQUE (condition_node_id, audience)",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_node_id",
      "audience"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "condition_messages_condition_id_audience_key",
     "sql": "UNIQUE (condition_id, audience)",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_id",
      "audience"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_messages_condition_node_id_fkey",
     "sql": "FOREIGN KEY (condition_node_id) REFERENCES condition_nodes(id) ON DELETE CASCADE",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_node_id"
     ],
     "refTable": "condition_nodes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_messages_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Set when this is the condition's overall message",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Against the needs_item_removal gate's condition, audience 'staff': message 'Only Credit can remove a Needs List item.', guidance 'Email Credit to ask — there is deliberately no button.' This is the matrix cell 'no — email Credit' turned into two columns a client manager can actually read.",
   "existing": "",
   "indexes": [
    "condition_id",
    "condition_node_id"
   ],
   "triggers": []
  },
  {
   "name": "condition_variable_refs",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "A rebuilt-on-save index of which condition uses which variable, so an administrator can be told 'renaming Buy Rate touches these three gates and eleven field rules' before they rename it, not afterwards.",
   "columns": [
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "The condition"
    },
    {
     "name": "node_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_nodes",
     "note": "The clause that refers to it"
    },
    {
     "name": "variable_id",
     "type": "uuid",
     "key": "fk",
     "ref": "condition_variables",
     "note": "The variable referred to"
    },
    {
     "name": "via_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Set when the reference arrives through a reused condition, so transitive breakage is visible too"
    },
    {
     "name": "is_sensitive",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Copied from the variable, so a query can answer 'which rules touch sensitive data' without a join"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "condition_variable_refs_pkey",
     "sql": "PRIMARY KEY (condition_id, node_id, variable_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_id",
      "node_id",
      "variable_id"
     ]
    },
    {
     "kind": "foreign_key",
     "name": "condition_variable_refs_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions(id) ON DELETE CASCADE",
     "note": "",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_variable_refs_node_id_fkey",
     "sql": "FOREIGN KEY (node_id) REFERENCES condition_nodes(id) ON DELETE CASCADE",
     "note": "",
     "enforced": true,
     "columns": [
      "node_id"
     ],
     "refTable": "condition_nodes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "condition_variable_refs_variable_id_fkey",
     "sql": "FOREIGN KEY (variable_id) REFERENCES condition_variables(id) ON DELETE RESTRICT",
     "note": "",
     "enforced": true,
     "columns": [
      "variable_id"
     ],
     "refTable": "condition_variables",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "trigger",
     "name": "condition_variable_refs_compile_only",
     "sql": "Maintained only by the compile trigger — nothing writes this table by hand",
     "note": "nothing writes this table by hand",
     "enforced": true,
     "trigger": "compile_only"
    },
    {
     "kind": "foreign_key",
     "name": "condition_variable_refs_via_condition_id_fkey",
     "sql": "FOREIGN KEY (via_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Set when the reference arrives through a reused condition, so transitive breakage is visible too",
     "enforced": true,
     "columns": [
      "via_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "condition_id",
    "node_id",
    "variable_id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Three rows for loan.transaction_type: from processing_gate node 2a, from the is_refinance condition, and from the purchase needs rule — which is how the studio answers 'if Property Type gains Condo and Townhouse, what has to be re-checked?'",
   "existing": "",
   "indexes": [
    "condition_id",
    "node_id",
    "variable_id",
    "via_condition_id"
   ],
   "triggers": [
    "compile_only"
   ]
  },
  {
   "name": "gate_definitions",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "Attaches a condition to the thing it guards — a status move, generating the LOI, approving a review, removing a Needs List item — together with the refusal code to return and who, if anyone, may override.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published version of the process this gate belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "processing_gate · loi_generation · loan_docs_generation · servicing_tape · review_approval · needs_item_removal"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "guarded_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "transition · action · generation · send · field_write · report — gates are not only on transitions, which is why three of the four enforced rules have no transition row today"
    },
    {
     "name": "transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The move it guards, when it guards a move"
    },
    {
     "name": "guarded_ref",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Otherwise the action or artifact key from the action registry — 'remove_needs_item', 'loi_package', 'servicing_tape'"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "What must be true. Only a condition whose validation_state is 'valid' may be named here"
    },
    {
     "name": "refusal_code",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "409 for an unmet gate, 403 for a permission, 422 for an illegal move, 400 for a missing note. The distinct codes are a contract the API already keeps"
    },
    {
     "name": "override_policy_id",
     "type": "uuid",
     "key": "fk",
     "ref": "override_policies",
     "note": "Who may pass it anyway, and on what terms. Empty means no override exists"
    },
    {
     "name": "enforce_in_database",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "This gate also has a database trigger behind it. The row is the message and the screen; the trigger is the invariant. The studio must show this and refuse to soften such a gate without a migration"
    },
    {
     "name": "evaluate_on",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "render (grey the button and say why) · write (refuse the request) · both. Hiding a button is never enforcement, so 'write' is always present"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Turned off rather than deleted"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "D-029, D-034, 13-system-design Part 2"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "gate_definitions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "gate_definitions_guarded_kind_check",
     "sql": "CHECK (guarded_kind IN ('transition','action','generation','send','field_write','report'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "guarded_kind",
      "values": [
       "transition",
       "action",
       "generation",
       "send",
       "field_write",
       "report"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "gate_definitions_check",
     "sql": "CHECK ((guarded_kind = 'transition') = (transition_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "guarded_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "transition"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "transition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "gate_definitions_refusal_code_check",
     "sql": "CHECK (refusal_code IN (400,403,404,409,422))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "refusal_code",
      "values": [
       400,
       403,
       404,
       409,
       422
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "gate_definitions_evaluate_on_check",
     "sql": "CHECK ('write' = ANY (evaluate_on))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "any",
      "value": "write",
      "col": "evaluate_on"
     }
    },
    {
     "kind": "foreign_key",
     "name": "gate_definitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published version of the process this gate belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_definitions_transition_id_fkey",
     "sql": "FOREIGN KEY (transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The move it guards, when it guards a move",
     "enforced": true,
     "columns": [
      "transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_definitions_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "What must be true. Only a condition whose validation_state is 'valid' may be named here",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_definitions_override_policy_id_fkey",
     "sql": "FOREIGN KEY (override_policy_id) REFERENCES override_policies (id)  [derived from the column]",
     "note": "Who may pass it anyway, and on what terms. Empty means no override exists",
     "enforced": true,
     "columns": [
      "override_policy_id"
     ],
     "refTable": "override_policies",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'no_fly_clear', guarded_kind 'generation', guarded_ref 'loi_package', condition_id → no_fly_clear, refusal_code 403, override_policy_id → no_fly_override, enforce_in_database true, evaluate_on '{render,write}' — the block that stops the LOI being generated while a match sits unresolved, and puts the red banner on the record.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "transition_id",
    "condition_id",
    "override_policy_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "override_policies",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "The terms on which a gate can be passed anyway: which roles may do it, what reason they must give, who gets told, how long it holds, and whether the record survives the person it was about.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "management_gate_override · no_fly_override"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "allowed_role_ids",
     "type": "uuid[]",
     "key": "",
     "ref": "",
     "note": "Which roles may override. A trigger checks every id against roles, because an array cannot carry a foreign key — an honest weakness, taken here because the list is two roles long"
    },
    {
     "name": "reason_required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True everywhere today. Dan's rule is that an override is recorded with a reason, always"
    },
    {
     "name": "reason_min_length",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "So 'ok' is not a reason"
    },
    {
     "name": "reason_options",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Optional canned reasons the studio offers alongside free text — 'Different person, DOB verified'"
    },
    {
     "name": "requires_second_approver",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Reserved: nothing needs two signatures today, and saying so is cheaper than discovering it later"
    },
    {
     "name": "second_approver_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Who the second signature must come from"
    },
    {
     "name": "notify_role_ids",
     "type": "uuid[]",
     "key": "",
     "ref": "",
     "note": "Who is told that an override happened"
    },
    {
     "name": "scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "single_attempt (this click only) · loan (any gate on this loan) · loan_and_gate (this gate on this loan, until revoked). A No Fly override is loan_and_gate, so the next LOI attempt is not blocked…"
    },
    {
     "name": "expires_after_hours",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Empty means it stands until revoked"
    },
    {
     "name": "retain_after_subject_removed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The record that management once cleared this name survives the guarantor being removed from the loan — Q-034, answered as a column"
    },
    {
     "name": "audit_action",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The action name written into events, so overrides are findable as a class"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Turned off rather than deleted"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "override_policies_key_key",
     "sql": "UNIQUE (key)",
     "note": "",
     "enforced": true,
     "columns": [
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "override_policies_scope_check",
     "sql": "CHECK (scope IN ('single_attempt','loan','loan_and_gate'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "scope",
      "values": [
       "single_attempt",
       "loan",
       "loan_and_gate"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "override_policies_check",
     "sql": "CHECK (NOT reason_required OR reason_min_length >= 1)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "reason_required",
         "negated": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "reason_min_length"
        },
        "cmp": ">=",
        "right": {
         "e": "lit",
         "value": 1
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "override_policies_check1",
     "sql": "CHECK (NOT requires_second_approver OR second_approver_role_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "requires_second_approver",
         "negated": false
        }
       },
       {
        "op": "is_not_null",
        "col": "second_approver_role_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "override_policies_allowed_role_ids_check",
     "sql": "CHECK (array_length(allowed_role_ids,1) > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "array_length",
       "args": [
        {
         "e": "col",
         "col": "allowed_role_ids"
        },
        {
         "e": "lit",
         "value": 1
        }
       ]
      },
      "cmp": ">",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "override_policies_second_approver_role_id_fkey",
     "sql": "FOREIGN KEY (second_approver_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Who the second signature must come from",
     "enforced": true,
     "columns": [
      "second_approver_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'no_fly_override', allowed_role_ids {Management, Admin}, reason_required true, reason_min_length 10, scope 'loan_and_gate', retain_after_subject_removed true, notify_role_ids {Credit}, audit_action 'no_fly_override' — and the name still stays on the No Fly list afterwards, because the override lives here and never touches no_fly_entries.",
   "existing": "",
   "indexes": [
    "second_approver_role_id"
   ],
   "triggers": []
  },
  {
   "name": "rule_sets",
   "area": "rules",
   "kind": "config",
   "relation": "table",
   "purpose": "A named, ordered family of rules — the Needs List, field access, email triggers — together with the rule for what happens when two of them disagree.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published version of the process this set belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "needs_list · field_access · document_routing · email_triggers · task_list · report_filters"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "domain",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the rules in it produce — needs_list · field_access · document_routing · email_trigger · validation · report_filter · task_list · assignment"
    },
    {
     "name": "resolution",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ordered_last_wins (a later remove beats an earlier add — the Needs List) · first_match_wins (a template variant by state) · most_restrictive_wins (permissions: any hidden beats any grant, which is…"
    },
    {
     "name": "stop_on_first_match",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Stop evaluating once one rule matches — used with first_match_wins"
    },
    {
     "name": "default_outcome",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What holds when no rule matches. For field access it is 'hidden', which is why an unmapped field is invisible rather than public"
    },
    {
     "name": "reevaluate_on",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "permutation_change · stage_change · party_added · on_write · scheduled — what makes this set run again"
    },
    {
     "name": "max_rules",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "A ceiling, so one set cannot quietly become a program"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Turned off rather than deleted"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "D-041 for the Needs List retirement semantics; 05-roles.md gap F4 for field access"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "rule_sets_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "rule_sets_resolution_check",
     "sql": "CHECK (resolution IN ('ordered_last_wins','first_match_wins','most_restrictive_wins','union'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "resolution",
      "values": [
       "ordered_last_wins",
       "first_match_wins",
       "most_restrictive_wins",
       "union"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "rule_sets_domain_check",
     "sql": "CHECK (domain IN ('needs_list','field_access','document_routing','email_trigger','validation','report_filter','task_list','assignment'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "domain",
      "values": [
       "needs_list",
       "field_access",
       "document_routing",
       "email_trigger",
       "validation",
       "report_filter",
       "task_list",
       "assignment"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "rule_sets_check",
     "sql": "CHECK (NOT stop_on_first_match OR resolution = 'first_match_wins')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "stop_on_first_match",
         "negated": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "resolution"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "first_match_wins"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "rule_sets_max_rules_check",
     "sql": "CHECK (max_rules BETWEEN 1 AND 2000)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "and",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "max_rules"
        },
        "cmp": ">=",
        "right": {
         "e": "lit",
         "value": 1
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "max_rules"
        },
        "cmp": "<=",
        "right": {
         "e": "lit",
         "value": 2000
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "rule_sets_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published version of the process this set belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'needs_list', domain 'needs_list', resolution 'ordered_last_wins', reevaluate_on '{permutation_change,party_added}', default_outcome '{}' — the set the eight branch rules and the nine standard items live in, where Credit marking an item not needed runs after and therefore beats the rule that added it.",
   "existing": "",
   "indexes": [
    "workflow_version_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "gate_overrides",
   "area": "rules",
   "kind": "audit",
   "relation": "table",
   "purpose": "The record that somebody with the right to do so passed a gate anyway — who, when, why, on what terms, and about whom — kept even if that guarantor later leaves the loan.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "gate_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "gate_definitions",
     "note": "Which gate was passed"
    },
    {
     "name": "condition_evaluation_id",
     "type": "bigint",
     "key": "fk",
     "ref": "loan_gate_evaluations",
     "note": "The refusal this override answers — so the reason sits next to what was actually unmet"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "override_policy_id",
     "type": "uuid",
     "key": "fk",
     "ref": "override_policies",
     "note": "The terms it was granted under, as they stood that day"
    },
    {
     "name": "granted_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who granted it"
    },
    {
     "name": "granted_role_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which of that person's roles carried the right — a person holding two roles must not blur which one they used"
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Their words. Mandatory"
    },
    {
     "name": "reason_code",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The canned reason chosen, when one was"
    },
    {
     "name": "subject_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the override is about — loan · loan_party · loan_requirement"
    },
    {
     "name": "subject_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Which row"
    },
    {
     "name": "subject_snapshot",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "A copy of the subject as it read that day, so the record survives the guarantor being removed"
    },
    {
     "name": "expires_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it stops holding, if it ever does"
    },
    {
     "name": "revoked_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Set instead of deleting"
    },
    {
     "name": "revoked_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who withdrew it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was granted"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "gate_overrides_reason_check",
     "sql": "CHECK (length(btrim(reason)) > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "call",
       "fn": "length",
       "args": [
        {
         "e": "call",
         "fn": "btrim",
         "args": [
          {
           "e": "col",
           "col": "reason"
          }
         ]
        }
       ]
      },
      "cmp": ">",
      "right": {
       "e": "lit",
       "value": 0
      }
     }
    },
    {
     "kind": "check",
     "name": "gate_overrides_subject_kind_check",
     "sql": "CHECK (subject_kind IN ('loan','loan_party','loan_requirement'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "subject_kind",
      "values": [
       "loan",
       "loan_party",
       "loan_requirement"
      ],
      "negated": false
     }
    },
    {
     "kind": "trigger",
     "name": "gate_overrides_no_delete",
     "sql": "No DELETE grant — an override is withdrawn, never removed",
     "note": "an override is withdrawn, never removed",
     "enforced": true,
     "trigger": "no_delete"
    },
    {
     "kind": "trigger",
     "name": "gate_overrides_declared_trigger",
     "sql": "TRIGGER: refuse the insert unless granted_role_key is one of the policy's allowed roles and the reason meets reason_min_length",
     "note": "",
     "enforced": false,
     "trigger": "declared",
     "reason": "a cross-table trigger the design states in prose"
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_gate_definition_id_fkey",
     "sql": "FOREIGN KEY (gate_definition_id) REFERENCES gate_definitions (id)  [derived from the column]",
     "note": "Which gate was passed",
     "enforced": true,
     "columns": [
      "gate_definition_id"
     ],
     "refTable": "gate_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_condition_evaluation_id_fkey",
     "sql": "FOREIGN KEY (condition_evaluation_id) REFERENCES loan_gate_evaluations (id)  [derived from the column]",
     "note": "The refusal this override answers — so the reason sits next to what was actually unmet",
     "enforced": true,
     "columns": [
      "condition_evaluation_id"
     ],
     "refTable": "loan_gate_evaluations",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_override_policy_id_fkey",
     "sql": "FOREIGN KEY (override_policy_id) REFERENCES override_policies (id)  [derived from the column]",
     "note": "The terms it was granted under, as they stood that day",
     "enforced": true,
     "columns": [
      "override_policy_id"
     ],
     "refTable": "override_policies",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_granted_by_fkey",
     "sql": "FOREIGN KEY (granted_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who granted it",
     "enforced": true,
     "columns": [
      "granted_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "gate_overrides_revoked_by_fkey",
     "sql": "FOREIGN KEY (revoked_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who withdrew it",
     "enforced": true,
     "columns": [
      "revoked_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "gate 'no_fly_clear' on loan 2026-0412, granted by Marcus as 'management', reason 'Different person — date of birth and last four verified against the licence', subject_kind 'loan_party' pointing at Maria Lopez with a snapshot of her name, email and the matched list, scope loan_and_gate, no expiry. This row supersedes no_fly_overrides and loan_status_history.override_reason as the system of record; both stay as convenience copies.",
   "existing": "",
   "indexes": [
    "gate_definition_id",
    "condition_evaluation_id",
    "loan_id",
    "override_policy_id",
    "granted_by",
    "revoked_by"
   ],
   "triggers": [
    "no_delete",
    "declared"
   ]
  },
  {
   "name": "rule_simulations",
   "area": "rules",
   "kind": "runtime",
   "relation": "table",
   "purpose": "A dry run: describe a loan that does not exist, say who is looking at it, and get back which rules fire, which items appear, which fields each role would see, and exactly what a refusal would say.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "An optional name for a saved fixture — 'purchase_broker_two_guarantors_georgia'"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called in the studio"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which version of the process is being tried — including an unpublished draft, which is the point"
    },
    {
     "name": "source",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "fixture (typed by hand) · cloned_loan (a real loan copied and then altered) · live_loan (read-only, against a real loan)"
    },
    {
     "name": "source_loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan it was cloned from or run against"
    },
    {
     "name": "fixture",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The hypothetical loan: the dials, the add-on flags, the related-row states and counts, the dates. It must satisfy the same projection contract a real loan does"
    },
    {
     "name": "actor_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Whose eyes, when the question is about visibility"
    },
    {
     "name": "actor_role_keys",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Or simply which roles to simulate — the studio runs all twelve at once for a field-access preview"
    },
    {
     "name": "as_of",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "The clock the run uses, so business-day arithmetic and date conditions are reproducible"
    },
    {
     "name": "rule_set_ids",
     "type": "uuid[]",
     "key": "",
     "ref": "",
     "note": "Which sets to run; empty means all of them"
    },
    {
     "name": "result",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What came out: items produced, fields hidden/read/edit/required per role, gates passed and failed with their sentences, templates that would fire"
    },
    {
     "name": "is_regression_fixture",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Promoted into the test suite, so 'a client manager cannot remove a Needs List item' stops being a hand-written test and becomes a stored fixture"
    },
    {
     "name": "expected_result",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "For a regression fixture: what it must produce. A difference fails the build"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who ran it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "rule_simulations_source_check",
     "sql": "CHECK (source IN ('fixture','cloned_loan','live_loan'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "source",
      "values": [
       "fixture",
       "cloned_loan",
       "live_loan"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "rule_simulations_check",
     "sql": "CHECK (source = 'fixture' OR source_loan_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "source"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "fixture"
        }
       },
       {
        "op": "is_not_null",
        "col": "source_loan_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "rule_simulations_check1",
     "sql": "CHECK (NOT is_regression_fixture OR (key IS NOT NULL AND expected_result IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "is_regression_fixture",
         "negated": false
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "key"
         },
         {
          "op": "is_not_null",
          "col": "expected_result"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "unique",
     "name": "rule_simulations_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key) WHERE key IS NOT NULL",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "note",
     "name": "rule_simulations_note",
     "sql": "A simulation never writes to loans, never sends, never generates — the evaluator runs with the outbox disabled",
     "note": "the evaluator runs with the outbox disabled",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "rule_simulations_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which version of the process is being tried — including an unpublished draft, which is the point",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "rule_simulations_source_loan_id_fkey",
     "sql": "FOREIGN KEY (source_loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan it was cloned from or run against",
     "enforced": true,
     "columns": [
      "source_loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "rule_simulations_actor_user_id_fkey",
     "sql": "FOREIGN KEY (actor_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Whose eyes, when the question is about visibility",
     "enforced": true,
     "columns": [
      "actor_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "rule_simulations_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who ran it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key 'tom_peach_street', fixture: Purchase · Broker · Heavy Reno · SFR · adding SF · two guarantors · Georgia · Fortress, appraisal at Invoice Sent, one authorization signed of two, track record Initial; actor roles {client_management}; result shows 21 Needs List items, the Legal Kick-off task present, the Broker field group visible, and processing_gate failing on two of four with the exact sentences the 409 would carry.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "source_loan_id",
    "actor_user_id",
    "created_by"
   ],
   "triggers": []
  },
  {
   "name": "permutation_dimensions",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "Every dial the loan can be set to — Transaction Type, Loan Type, Capital Source, and the add-on flags like Mid Construction — as a row, so a new one costs an insert rather than a release.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which workflow owns this dial — a DSCR-only workflow can carry a different set (table owned by the stage/workflow domain)"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — transaction_type, loan_type, mid_construction, adding_sf"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Dan's words on screen — Transaction Type, Mid Construction, Adding SF. Never derived from the key"
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "single_select (pick one), multi_select (pick several), flag (the Y/N add-ons), count (how many guarantors)"
    },
    {
     "name": "source",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "captured — somebody picks it; derived — the platform works it out from the record"
    },
    {
     "name": "derivation_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For derived dials only: guarantor_count reads loan_parties; attorney_state reads loans.property_state against jurisdictions"
    },
    {
     "name": "parent_dimension_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "The axis an add-on hangs off — Mid Construction hangs off Transaction Type. Nullable, and deliberately movable: Global Required has been filed under both Channel and Capital Source"
    },
    {
     "name": "capture_tab",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which tab it is set on — project for most, loan for Capital Source"
    },
    {
     "name": "capture_field_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The field that sets it, so the Permutations popup and the field registry stay in step"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order on the Permutations popup"
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Shown on screen where the build chose rather than the client — 'drives nothing yet', 'assumed by us'"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who named it and when — 'Dan 31 Jul', 'added verbally 15 Sept'"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired dials stay as rows so old loans still explain themselves"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "permutation_dimensions_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "permutation_dimensions_workflow_id_key_key",
     "sql": "UNIQUE (workflow_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "permutation_dimensions_kind_check",
     "sql": "CHECK (kind IN ('single_select','multi_select','flag','count'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "single_select",
       "multi_select",
       "flag",
       "count"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permutation_dimensions_source_check",
     "sql": "CHECK (source IN ('captured','derived'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "source",
      "values": [
       "captured",
       "derived"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "permutation_dimensions_check",
     "sql": "CHECK (source = 'captured' OR derivation_key IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "source"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "captured"
        }
       },
       {
        "op": "is_not_null",
        "col": "derivation_key"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "permutation_dimensions_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Which workflow owns this dial — a DSCR-only workflow can carry a different set (table owned by the stage/workflow domain)",
     "enforced": true,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "permutation_dimensions_parent_dimension_id_fkey",
     "sql": "FOREIGN KEY (parent_dimension_id) REFERENCES permutation_dimensions (id)  [derived from the column]",
     "note": "The axis an add-on hangs off — Mid Construction hangs off Transaction Type. Nullable, and deliberately movable: Global Required has been filed under both Channel and Capital Source",
     "enforced": true,
     "columns": [
      "parent_dimension_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "('Loan Type', key 'loan_type', kind single_select, source captured, parent NULL, capture_tab 'project', ordinal 40, source_note 'Dan 31 Jul; DSCR added verbally 2026-07-31') and its add-on ('Mid Construction', key 'mid_construction', kind flag, parent_dimension_id → Transaction Type, assumption_note NULL) and the derived one ('Guarantors', key 'guarantor_count', kind count, source derived, derivation_key 'guarantor_count').",
   "existing": "",
   "indexes": [
    "workflow_id",
    "parent_dimension_id"
   ],
   "triggers": []
  },
  {
   "name": "permutation_values",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "The value list for each dial — Purchase, Cash-out Refi, No-cash-out Refi — so the three competing property-type lists are a row edit rather than a migration.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "dimension_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "The dial this value belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — purchase, cash_out_refi, heavy_reno, fortress. A flag dimension carries exactly one value row, 'yes'"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it says on screen — Dan's words, so Light Reno stays Light Reno and not Light Rehab until he says otherwise"
    },
    {
     "name": "group_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A named family of values a rule can match as one — 'rtl' groups bridge, light_reno, heavy_reno and guc, so the Track Record rule names the family rather than re-listing four values"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order in the picker"
    },
    {
     "name": "is_default",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Pre-selected when the popup opens"
    },
    {
     "name": "assumption_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Rendered beside the value where nobody has confirmed it — Condo and Townhouse carry this until question 15 is answered"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the value came from"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A withdrawn value stays a row so loans that used it still read correctly"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "permutation_values_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "permutation_values_dimension_id_key_key",
     "sql": "UNIQUE (dimension_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "dimension_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "permutation_values_dimension_id_fkey",
     "sql": "FOREIGN KEY (dimension_id) REFERENCES permutation_dimensions (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "dimension_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Loan Type carries five rows: bridge / light_reno / heavy_reno / guc, each with group_key 'rtl', and dscr with group_key NULL. Capital Source carries fortress, scif, churchill — and the record's own 'X, Y, Z, etc.' becomes an insert rather than a placeholder.",
   "existing": "",
   "indexes": [
    "dimension_id"
   ],
   "triggers": []
  },
  {
   "name": "loan_permutations",
   "area": "needs",
   "kind": "runtime",
   "relation": "table",
   "purpose": "What this particular loan is set to — the rows that replace the four enum columns and ten booleans currently sitting on the loans table.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan this belongs to"
    },
    {
     "name": "dimension_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "Which dial"
    },
    {
     "name": "value_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_values",
     "note": "The value chosen. A multi-select dial has several rows; a flag that is off has no row at all"
    },
    {
     "name": "numeric_value",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "For count dials — the guarantor count, normally derived and written here as a cache so the rule evaluator does not re-count on every pass"
    },
    {
     "name": "set_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who set it — Credit, at the Permutations popup"
    },
    {
     "name": "set_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was set. The history of changes lives in events; this table is current state only"
    },
    {
     "name": "loan_number",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "status_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "status_since",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "loan_officer_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "client_manager_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "capital_partner_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "current_terms_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "property_street",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "property_city",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "property_state",
     "type": "char(2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "property_zip",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "approximate_loan_amount",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "transaction_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "loan_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "property_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "channel",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "portfolio_refinance",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "repeat_borrower",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "repeat_broker",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "global_required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "lot_split",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "condo_map",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "adus",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "adding_sf",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "mid_construction",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "weather_tight",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "extra_flags",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "purchase_price",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "purchase_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "estimated_aiv",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "estimated_arv",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "appraised_aiv",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "appraised_arv",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "final_total_budget",
     "type": "numeric(14,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "estimated_experience_tier",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "minimum_fico",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "minimum_ownership_pct",
     "type": "numeric(5,2)",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "vom_status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "payoff_status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "escrow_contact_provided",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "track_record_status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "target_submission_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "target_funding_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "loi_funding_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "psa_closing_date",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "rate_lock_expiration",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "insurance_paid",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    },
    {
     "name": "deleted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loans",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_permutations_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "loan_permutations_loan_id_dimension_id_value_id_key",
     "sql": "UNIQUE (loan_id, dimension_id, value_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id",
      "dimension_id",
      "value_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "loan_permutations_check",
     "sql": "CHECK ((value_id IS NOT NULL) <> (numeric_value IS NOT NULL)) — a row carries a picked value or a count, never both",
     "note": "a row carries a picked value or a count, never both",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "is_not_null",
       "col": "value_id"
      },
      "right": {
       "op": "is_not_null",
       "col": "numeric_value"
      },
      "negated": true
     }
    },
    {
     "kind": "foreign_key",
     "name": "loan_permutations_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_permutations_dimension_id_fkey",
     "sql": "FOREIGN KEY (dimension_id) REFERENCES permutation_dimensions (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "dimension_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_permutations_value_id_fkey",
     "sql": "FOREIGN KEY (value_id) REFERENCES permutation_values (id)  [derived from the column]",
     "note": "The value chosen. A multi-select dial has several rows; a flag that is off has no row at all",
     "enforced": true,
     "columns": [
      "value_id"
     ],
     "refTable": "permutation_values",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_permutations_set_by_fkey",
     "sql": "FOREIGN KEY (set_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who set it — Credit, at the Permutations popup",
     "enforced": true,
     "columns": [
      "set_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Loan 2026-114 carries seven rows: channel=broker, transaction_type=purchase, property_type=two_to_four, loan_type=heavy_reno, capital_source=fortress, adding_sf=yes, repeat_borrower=yes — plus one numeric row, guarantor_count=2. Mid Construction is simply absent, which is how a flag reads false.",
   "existing": "loans",
   "indexes": [
    "loan_id",
    "dimension_id",
    "value_id",
    "set_by"
   ],
   "triggers": []
  },
  {
   "name": "requirement_lists",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "The named lists this engine builds — the Needs List, the title and escrow closing checklist, the loan checklist inside the LOI — so the same machinery can be pointed at a different counterparty.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which workflow this list belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "needs_list, closing_checklist, loi_checklist, investor_package"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen — 'Needs List', in Dan's words"
    },
    {
     "name": "counterparty",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who is being asked: borrower, title, escrow, capital_partner, vendor, or internal (nobody outside sees it)"
    },
    {
     "name": "release_event_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What switches the counterparty's view on — 'kickoff_email_sent' for the Needs List; 'none' for a list nobody outside ever sees. Before it fires the portal says only that the list is being prepared"
    },
    {
     "name": "generated_at_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "The status at which the list is first built — LOI Issued for the Needs List, Approved for the closing checklist"
    },
    {
     "name": "regenerate_on_change",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether a permutation change rebuilds it. True for the Needs List; false for a list assembled once"
    },
    {
     "name": "carry_over_enabled",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether prior evidence from an earlier loan may be offered against this list"
    },
    {
     "name": "carry_over_match_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How a person is matched across loans — email today, which is the build's choice and not the client's"
    },
    {
     "name": "default_validity_days",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Fallback freshness window where the catalogue row does not set its own — 90 today, an assumption drawn from one remark about credit reports"
    },
    {
     "name": "settles_on_layer_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which review layer takes an item off the outstanding list — third_party for the Needs List, spreo for internal and information items"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order where several lists appear together"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Still in use"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_lists_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "requirement_lists_workflow_id_key_key",
     "sql": "UNIQUE (workflow_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "requirement_lists_counterparty_check",
     "sql": "CHECK (counterparty IN ('borrower','title','escrow','capital_partner','vendor','internal'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "counterparty",
      "values": [
       "borrower",
       "title",
       "escrow",
       "capital_partner",
       "vendor",
       "internal"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_lists_check",
     "sql": "CHECK (carry_over_enabled = false OR carry_over_match_key IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "carry_over_enabled"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "is_not_null",
        "col": "carry_over_match_key"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_lists_workflow_id_fkey",
     "sql": "FOREIGN KEY (workflow_id) REFERENCES workflows (id)",
     "note": "",
     "enforced": false,
     "columns": [
      "workflow_id"
     ],
     "refTable": "workflows",
     "refColumns": [
      "id"
     ],
     "composite": false,
     "reason": "references workflows, which is neither one of the 101 tables nor one of the 59 in database/schema.sql"
    },
    {
     "kind": "foreign_key",
     "name": "requirement_lists_generated_at_status_id_fkey",
     "sql": "FOREIGN KEY (generated_at_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "The status at which the list is first built — LOI Issued for the Needs List, Approved for the closing checklist",
     "enforced": true,
     "columns": [
      "generated_at_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "('Needs List', counterparty borrower, release_event_key 'kickoff_email_sent', carry_over_enabled true, match key email, settles_on_layer_key 'third_party') alongside ('Closing checklist', counterparty title, release_event_key 'none', carry_over_enabled false, settles_on_layer_key 'spreo') — the eight title and escrow items tracked with the same sockets and the same chasing, which is what reusability means here.",
   "existing": "",
   "indexes": [
    "workflow_id",
    "generated_at_status_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_types",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "EXTEND the existing catalogue of everything Spreo can ask for, so each item knows which list it belongs to, whose item it is, and which guarantors it applies to.",
   "columns": [
    {
     "name": "list_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_lists",
     "note": "ADD — which list this item belongs to. Existing rows default to the Needs List; the eight closing items point at the closing checklist"
    },
    {
     "name": "subject_scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — loan, guarantor, entity, broker, title or escrow. Generalises the existing per_guarantor boolean, which is kept as a deprecated mirror during cutover"
    },
    {
     "name": "party_ordinal_min",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — the first guarantor this applies to. Disclosures is 1; the short identity-only authorization for additional guarantors is 2"
    },
    {
     "name": "party_ordinal_max",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — the last. Disclosures is 1, so guarantors 2 and beyond see the 'Primary only' card instead of a socket; a driver's licence leaves it NULL, meaning everybody"
    },
    {
     "name": "borrower_label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — the plain-words name the client sees, distinct from the internal label. 'Received' is never a client-facing word"
    },
    {
     "name": "expected_file_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — how many files the socket expects. Three, for three months of bank statements, so the list can say 2 of 3 rather than just 'received'"
    },
    {
     "name": "carry_over_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — offer or never. Prior evidence is offered, never assumed"
    },
    {
     "name": "package_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — the named package it travels with when routing is 'package' — 'sponsor_package'. Today every item defaults to immediate because nobody has said which belong to a package"
    },
    {
     "name": "review_path_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — which chain of review layers applies. The seam with the review-layer domain: internal items skip the third party entirely"
    },
    {
     "name": "group_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "EXISTING — but drop the CHECK constraint that freezes the ten groups, so adding a group is an insert. Scoped by list_id"
    },
    {
     "name": "per_guarantor",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "EXISTING — kept, deprecated, and maintained as a mirror of subject_scope = 'guarantor' until every reader has moved"
    },
    {
     "name": "validity_days",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "EXISTING — how long a prior copy stays good. 90 for a credit report, and an open question for a government ID"
    },
    {
     "name": "borrower_facing",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "EXISTING — drives the portal filter and the recurring email. False for the credit report, background check, PACER, UCC search, sponsor search, org chart, VOM and Payoff"
    },
    {
     "name": "locked_to_borrower",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "EXISTING — only the client may satisfy it; staff cannot upload on their behalf"
    },
    {
     "name": "signature_channel",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "EXISTING — docusign or none"
    },
    {
     "name": "default_routing",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "EXISTING — immediate on Spreo approval, or waits for its package"
    },
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "internal",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table requirement_types",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_types_pkey",
     "sql": "EXISTING PRIMARY KEY (id), UNIQUE (key) — widen to UNIQUE (list_id, key) so two lists may both hold an item called 'settlement_statement'",
     "note": "widen to UNIQUE (list_id, key) so two lists may both hold an item called 'settlement_statement'",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "requirement_types_subject_scope_check",
     "sql": "ADD CHECK (subject_scope IN ('loan','guarantor','entity','broker','title','escrow'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "subject_scope",
      "values": [
       "loan",
       "guarantor",
       "entity",
       "broker",
       "title",
       "escrow"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_types_check",
     "sql": "ADD CHECK (party_ordinal_min IS NULL OR party_ordinal_max IS NULL OR party_ordinal_max >= party_ordinal_min)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "party_ordinal_min"
       },
       {
        "op": "is_null",
        "col": "party_ordinal_max"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "party_ordinal_max"
        },
        "cmp": ">=",
        "right": {
         "e": "col",
         "col": "party_ordinal_min"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "requirement_types_check1",
     "sql": "ADD CHECK (subject_scope = 'guarantor' OR (party_ordinal_min IS NULL AND party_ordinal_max IS NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "subject_scope"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "guarantor"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_null",
          "col": "party_ordinal_min"
         },
         {
          "op": "is_null",
          "col": "party_ordinal_max"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "requirement_types_carry_over_mode_check",
     "sql": "ADD CHECK (carry_over_mode IN ('offer','never'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "carry_over_mode",
      "values": [
       "offer",
       "never"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_types_list_id_fkey",
     "sql": "FOREIGN KEY (list_id) REFERENCES requirement_lists (id)  [derived from the column]",
     "note": "ADD — which list this item belongs to. Existing rows default to the Needs List; the eight closing items point at the closing checklist",
     "enforced": true,
     "columns": [
      "list_id"
     ],
     "refTable": "requirement_lists",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "'Signed Federal Disclosures' — list_id Needs List, subject_scope guarantor, party_ordinal_min 1, party_ordinal_max 1, signature_channel docusign, borrower_facing true, borrower_label 'Federal disclosures to sign'. Beside it, 'Authorization — additional guarantor' — subject_scope guarantor, party_ordinal_min 2, party_ordinal_max NULL, source_note 'identity and credit only; no payoff, VOM or escrow language (D-022)'.",
   "existing": "requirement_types",
   "indexes": [
    "list_id"
   ],
   "triggers": []
  },
  {
   "name": "needs_rules",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "EXTEND the existing rule table so a rule knows which list it builds, whether it adds, removes or rewrites an item, and — in plain English — why.",
   "columns": [
    {
     "name": "list_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_lists",
     "note": "ADD — which list this rule contributes to. The same engine, pointed at the closing checklist, is the same table with a different list_id"
    },
    {
     "name": "effect",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — add, remove or amend. Amend is what lets DSCR rewrite the Track Record item's wording without adding a second item. Replaces the existing two-value action column"
    },
    {
     "name": "provenance_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — the sentence shown beside the item: 'Because this is a Purchase'. Not optional; a rule that cannot explain itself does not go on a client's list"
    },
    {
     "name": "label_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — for amend: the new wording. 'List of stabilized or sold properties within the past 36 months'"
    },
    {
     "name": "description_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — for amend: the longer explanation shown to the borrower"
    },
    {
     "name": "routing_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — immediate or package, where this rule's context should override the catalogue default"
    },
    {
     "name": "package_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — the package the generated item joins"
    },
    {
     "name": "subject_scope_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — rare, for a rule that fans an otherwise loan-level item out per party"
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — the rule's own version. A sent list points at the version it was built from, exactly as a sent email points at its template version"
    },
    {
     "name": "effective_from",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "ADD — when this version took effect"
    },
    {
     "name": "effective_to",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "ADD — when it stopped. A retired rule is never deleted, so an old loan's list still explains itself"
    },
    {
     "name": "superseded_by_id",
     "type": "uuid",
     "key": "fk",
     "ref": "needs_rules",
     "note": "ADD — the version that replaced this one"
    },
    {
     "name": "condition",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "EXISTING — demoted to a denormalised snapshot the rule editor writes for debugging. The evaluator reads needs_rule_conditions and never this column"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "EXISTING — rules run in this order, and order matters: adds before removes, amends last"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "EXISTING — a rule can be switched off without being lost"
    },
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Inherited from the Phase 1 table needs_rules",
     "inherited": true
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table needs_rules",
     "inherited": true
    },
    {
     "name": "action",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table needs_rules",
     "inherited": true
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table needs_rules",
     "inherited": true
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table needs_rules",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "needs_rules_pkey",
     "sql": "EXISTING PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "needs_rules_effect_check",
     "sql": "ADD CHECK (effect IN ('add','remove','amend'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "effect",
      "values": [
       "add",
       "remove",
       "amend"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "needs_rules_check",
     "sql": "ADD CHECK (effect <> 'amend' OR label_override IS NOT NULL OR description_override IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "effect"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "amend"
        }
       },
       {
        "op": "is_not_null",
        "col": "label_override"
       },
       {
        "op": "is_not_null",
        "col": "description_override"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "needs_rules_provenance_text_check",
     "sql": "ADD CHECK (provenance_text IS NOT NULL) — enforced after backfill",
     "note": "enforced after backfill",
     "enforced": true,
     "predicate": {
      "op": "is_not_null",
      "col": "provenance_text"
     }
    },
    {
     "kind": "foreign_key",
     "name": "needs_rules_list_id_fkey",
     "sql": "ADD FOREIGN KEY (list_id) REFERENCES requirement_lists (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "list_id"
     ],
     "refTable": "requirement_lists",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "needs_rules_superseded_by_id_fkey",
     "sql": "FOREIGN KEY (superseded_by_id) REFERENCES needs_rules (id)  [derived from the column]",
     "note": "ADD — the version that replaced this one",
     "enforced": true,
     "columns": [
      "superseded_by_id"
     ],
     "refTable": "needs_rules",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "('Purchases need the PSA and the escrow contact', list Needs List, effect add, requirement_type PSA, provenance_text 'Because this is a Purchase', ordinal 200) and the amend beside it ('RTL track record reads 36 months', effect amend, requirement_type Track Record, label_override 'List of stabilized or sold properties within the past 36 months', provenance_text 'Because this is a bridge or renovation loan').",
   "existing": "needs_rules",
   "indexes": [
    "list_id",
    "superseded_by_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_list_actions",
   "area": "needs",
   "kind": "config",
   "relation": "table",
   "purpose": "The registry of things a person can do to a list — add an item, remove one, restore one, release it to the client — and what somebody who may not do it is told instead.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier — this is the id the permission matrix grants against"
    },
    {
     "name": "list_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_lists",
     "note": "The list"
    },
    {
     "name": "action",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "add_item, remove_item, restore_item, release_to_counterparty, accept_carry_over, edit_label, add_followup"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The verb on the button — 'Mark not needed', not 'Delete'"
    },
    {
     "name": "requires_reason",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether the action is refused without a typed reason. True for remove_item"
    },
    {
     "name": "soft_only",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether the action may ever destroy the row. Always true — a removed item goes to the drawer and can be restored"
    },
    {
     "name": "render_control_when_denied",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "False for remove_item: a role without the grant sees no button at all, because Dan asked for none — 'it's distracting'"
    },
    {
     "name": "denied_hint",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What a role without the grant is shown instead — 'Ask Credit by email'"
    },
    {
     "name": "denied_hint_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template the hint opens, so the client manager's request to Credit is one click and is logged"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_list_actions_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "requirement_list_actions_list_id_action_key",
     "sql": "UNIQUE (list_id, action)",
     "note": "",
     "enforced": true,
     "columns": [
      "list_id",
      "action"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "requirement_list_actions_action_check",
     "sql": "CHECK (action IN ('add_item','remove_item','restore_item','release_to_counterparty','accept_carry_over','edit_label','add_followup'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "action",
      "values": [
       "add_item",
       "remove_item",
       "restore_item",
       "release_to_counterparty",
       "accept_carry_over",
       "edit_label",
       "add_followup"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_list_actions_soft_only_check",
     "sql": "CHECK (soft_only = true) — the engine has no hard-delete path at all",
     "note": "the engine has no hard-delete path at all",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "soft_only"
      },
      "cmp": "=",
      "right": {
       "e": "lit",
       "value": true
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_list_actions_list_id_fkey",
     "sql": "FOREIGN KEY (list_id) REFERENCES requirement_lists (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "list_id"
     ],
     "refTable": "requirement_lists",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_list_actions_denied_hint_template_id_fkey",
     "sql": "FOREIGN KEY (denied_hint_template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template the hint opens, so the client manager's request to Credit is one click and is logged",
     "enforced": true,
     "columns": [
      "denied_hint_template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "(Needs List, remove_item, label 'Mark not needed', requires_reason true, render_control_when_denied false, denied_hint 'Ask Credit by email', template → the removal-request template). Who actually holds it — Credit and Admin, at every stage, for the life of the loan, surviving Credit's drop to read-only at LOI Signed — is a grant row in the RBAC domain pointing at this action's id, not a column here.",
   "existing": "",
   "indexes": [
    "list_id",
    "denied_hint_template_id"
   ],
   "triggers": []
  },
  {
   "name": "loan_requirements",
   "area": "needs",
   "kind": "runtime",
   "relation": "table",
   "purpose": "EXTEND the existing socket table so each item knows which list it belongs to, which run produced it, whether anyone has touched it, and whether a rebuild retired it.",
   "columns": [
    {
     "name": "list_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_lists",
     "note": "ADD — which list this socket is on. Existing rows backfill to the Needs List; the closing checklist stops needing its own reserved table"
    },
    {
     "name": "counterparty_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "ADD — the title company or escrow officer an item is asked of. Generalises the existing party_id, which today can only mean a guarantor"
    },
    {
     "name": "party_ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — a snapshot of the guarantor's position when the socket was made, so the document variant stays right even if ordering later shifts"
    },
    {
     "name": "generated_in_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "ADD — the run that created this socket"
    },
    {
     "name": "last_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "ADD — the most recent run that looked at it, so 'kept' is a fact and not an inference"
    },
    {
     "name": "retired_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "ADD — set when a rebuild retired it because no rule asks for it any more. Deliberately distinct from not_needed_at, which is a person's decision and Credit's alone"
    },
    {
     "name": "retired_in_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "ADD — which rebuild retired it"
    },
    {
     "name": "satisfied_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "ADD — the first moment submission_state became received. The engine reads this rather than counting files, so 'already submitted never disappears' is one comparison"
    },
    {
     "name": "touched_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "ADD — the first moment anybody did anything to it: a file, a review decision, a follow-up, a note. The other half of the retirement test"
    },
    {
     "name": "borrower_label_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "ADD — a one-off plain-words label for this loan only"
    },
    {
     "name": "expected_file_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "ADD — copied from the catalogue at generation, so 'X of Y documents' survives a later catalogue edit"
    },
    {
     "name": "origin",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "EXISTING — rule, partner, credit_added, cm_added, third_party_added, underwriter_added, carry_over. Now joins requirement_origin_policies rather than being read by an if-statement"
    },
    {
     "name": "needs_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "needs_rules",
     "note": "EXISTING — kept as the first rule that produced it; the full set of reasons now lives in loan_requirement_reasons"
    },
    {
     "name": "not_needed_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "EXISTING — Credit's reason, mandatory, and the item goes to the drawer rather than being deleted"
    },
    {
     "name": "released_to_client_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "EXISTING — stamped when the list's release event fires. Before it, the portal shows only that the list is being prepared"
    },
    {
     "name": "carried_from_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "EXISTING — kept, with the detail of the carry-over now in requirement_carry_overs"
    },
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "label_override",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "package_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "routing",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "borrower_facing",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "locked_to_borrower",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "not_needed_by",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "not_needed_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "restored_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "submission_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "spreo_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "third_party_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "underwriter_state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table loan_requirements",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_requirements_pkey",
     "sql": "EXISTING PRIMARY KEY (id) and the existing state CHECKs",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "loan_requirements_check",
     "sql": "ADD CHECK (retired_at IS NULL OR not_needed_at IS NULL) — a row is retired by the engine or removed by a person, never described as both",
     "note": "a row is retired by the engine or removed by a person, never described as both",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "retired_at"
       },
       {
        "op": "is_null",
        "col": "not_needed_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_requirements_check1",
     "sql": "ADD CHECK (satisfied_at IS NULL OR touched_at IS NOT NULL) — submitting counts as touching",
     "note": "submitting counts as touching",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "satisfied_at"
       },
       {
        "op": "is_not_null",
        "col": "touched_at"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_list_id_fkey",
     "sql": "ADD FOREIGN KEY (list_id) REFERENCES requirement_lists (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "list_id"
     ],
     "refTable": "requirement_lists",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_counterparty_party_id_fkey",
     "sql": "ADD FOREIGN KEY (counterparty_party_id) REFERENCES parties (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "counterparty_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_generated_in_run_id_fkey",
     "sql": "FOREIGN KEY (generated_in_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "ADD — the run that created this socket",
     "enforced": true,
     "columns": [
      "generated_in_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_last_run_id_fkey",
     "sql": "FOREIGN KEY (last_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "ADD — the most recent run that looked at it, so 'kept' is a fact and not an inference",
     "enforced": true,
     "columns": [
      "last_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_retired_in_run_id_fkey",
     "sql": "FOREIGN KEY (retired_in_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "ADD — which rebuild retired it",
     "enforced": true,
     "columns": [
      "retired_in_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_needs_rule_id_fkey",
     "sql": "FOREIGN KEY (needs_rule_id) REFERENCES needs_rules (id)  [derived from the column]",
     "note": "EXISTING — kept as the first rule that produced it; the full set of reasons now lives in loan_requirement_reasons",
     "enforced": true,
     "columns": [
      "needs_rule_id"
     ],
     "refTable": "needs_rules",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirements_carried_from_id_fkey",
     "sql": "FOREIGN KEY (carried_from_id) REFERENCES loan_requirements (id)  [derived from the column]",
     "note": "EXISTING — kept, with the detail of the carry-over now in requirement_carry_overs",
     "enforced": true,
     "columns": [
      "carried_from_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Tom's driver's licence on loan 2026-114: list_id Needs List, requirement_type driver_license, party_id Tom, party_ordinal 1, origin carry_over, submission_state received, satisfied_at set, spreo_state NULL and third_party_state NULL — because carrying it over satisfied the submission only and it still runs the whole review path.",
   "existing": "loan_requirements",
   "indexes": [
    "list_id",
    "counterparty_party_id",
    "generated_in_run_id",
    "last_run_id",
    "retired_in_run_id",
    "needs_rule_id",
    "carried_from_id"
   ],
   "triggers": []
  },
  {
   "name": "loan_requirement_reasons",
   "area": "needs",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Why each item is on the list — one row per reason — so the list can explain itself and so an item with two reasons does not vanish when one of them stops applying.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_requirement_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "The socket"
    },
    {
     "name": "rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "needs_rules",
     "note": "The rule that asked for it, where a rule did. Null for a hand-added item"
    },
    {
     "name": "origin",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "rule, partner, credit_added, cm_added, third_party_added, underwriter_added, carry_over — the same vocabulary as the socket, because one socket can have reasons of several kinds"
    },
    {
     "name": "reason_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The sentence shown on screen — 'Because this is a Purchase'. Copied from the rule at generation so the wording that was shown is the wording that stays"
    },
    {
     "name": "dimension_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_dimensions",
     "note": "Which dial made it fire"
    },
    {
     "name": "permutation_value_id",
     "type": "uuid",
     "key": "fk",
     "ref": "permutation_values",
     "note": "And which value — so 'Purchase' is a link, not a string"
    },
    {
     "name": "added_in_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "The run that added this reason"
    },
    {
     "name": "removed_in_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "The run in which the reason stopped applying. The reason is never deleted, so the history of why an item was asked for survives"
    },
    {
     "name": "added_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who added it, for a hand-added reason"
    },
    {
     "name": "added_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the person typed when they added the item by hand"
    },
    {
     "name": "added_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_requirement_reasons_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "loan_requirement_reasons_origin_check",
     "sql": "CHECK (origin IN ('rule','partner','credit_added','cm_added','third_party_added','underwriter_added','carry_over'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "origin",
      "values": [
       "rule",
       "partner",
       "credit_added",
       "cm_added",
       "third_party_added",
       "underwriter_added",
       "carry_over"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_requirement_reasons_check",
     "sql": "CHECK (rule_id IS NOT NULL OR added_by IS NOT NULL) — a reason comes from a rule or from a person",
     "note": "a reason comes from a rule or from a person",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_not_null",
        "col": "rule_id"
       },
       {
        "op": "is_not_null",
        "col": "added_by"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_loan_requirement_id_fkey",
     "sql": "FOREIGN KEY (loan_requirement_id) REFERENCES loan_requirements (id) ON DELETE CASCADE",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_requirement_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_rule_id_fkey",
     "sql": "FOREIGN KEY (rule_id) REFERENCES needs_rules (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "rule_id"
     ],
     "refTable": "needs_rules",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_dimension_id_fkey",
     "sql": "FOREIGN KEY (dimension_id) REFERENCES permutation_dimensions (id)  [derived from the column]",
     "note": "Which dial made it fire",
     "enforced": true,
     "columns": [
      "dimension_id"
     ],
     "refTable": "permutation_dimensions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_permutation_value_id_fkey",
     "sql": "FOREIGN KEY (permutation_value_id) REFERENCES permutation_values (id)  [derived from the column]",
     "note": "And which value — so 'Purchase' is a link, not a string",
     "enforced": true,
     "columns": [
      "permutation_value_id"
     ],
     "refTable": "permutation_values",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_added_in_run_id_fkey",
     "sql": "FOREIGN KEY (added_in_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "The run that added this reason",
     "enforced": true,
     "columns": [
      "added_in_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_removed_in_run_id_fkey",
     "sql": "FOREIGN KEY (removed_in_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "The run in which the reason stopped applying. The reason is never deleted, so the history of why an item was asked for survives",
     "enforced": true,
     "columns": [
      "removed_in_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_reasons_added_by_fkey",
     "sql": "FOREIGN KEY (added_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who added it, for a hand-added reason",
     "enforced": true,
     "columns": [
      "added_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "The Schedule of Real Estate for Tom carries two live reasons: one from the standard-list rule ('Every loan needs this from each guarantor') and one from the more-than-one-guarantor rule ('Because there is more than one guarantor'). Remove the second guarantor and only the second reason is struck; the socket stays, because the first reason still stands.",
   "existing": "",
   "indexes": [
    "loan_requirement_id",
    "rule_id",
    "dimension_id",
    "permutation_value_id",
    "added_in_run_id",
    "removed_in_run_id",
    "added_by"
   ],
   "triggers": []
  },
  {
   "name": "requirement_generation_runs",
   "area": "needs",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Every time a list was built or rebuilt — what set it off, what the loan looked like at the time, and whether it was a preview or the real thing.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "list_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_lists",
     "note": "Which list was built"
    },
    {
     "name": "trigger",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "permutations_saved, guarantor_added, guarantor_removed, capital_source_set, manual_rebuild, list_config_changed, carry_over_scan"
    },
    {
     "name": "triggered_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who set it off. Null where the system did"
    },
    {
     "name": "permutation_snapshot",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What every dial read at that moment, so a run can be re-explained years later even after the value list has changed"
    },
    {
     "name": "ruleset_version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Which generation of the rules ran. Bumped by any write to needs_rules or its conditions"
    },
    {
     "name": "dry_run",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True for the preview Credit sees before saving — the diff rows are written, nothing else moves"
    },
    {
     "name": "applied_run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "For a dry run, the real run that later applied it — so a preview shown and a change made can be tied together"
    },
    {
     "name": "items_added",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Counts, so the preview can say '3 added, 1 retired, 2 kept' without recounting"
    },
    {
     "name": "items_kept",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Unchanged"
    },
    {
     "name": "items_retired",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Retired by this run"
    },
    {
     "name": "items_retained",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Would have retired but were protected — the number that must never be silently zero"
    },
    {
     "name": "started_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it ran"
    },
    {
     "name": "finished_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it finished"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties the run to the request, the events rows and any email it caused"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_generation_runs_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "requirement_generation_runs_trigger_check",
     "sql": "CHECK (trigger IN ('permutations_saved','guarantor_added','guarantor_removed','capital_source_set','manual_rebuild','list_config_changed','carry_over_scan'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "trigger",
      "values": [
       "permutations_saved",
       "guarantor_added",
       "guarantor_removed",
       "capital_source_set",
       "manual_rebuild",
       "list_config_changed",
       "carry_over_scan"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_generation_runs_check",
     "sql": "CHECK (dry_run = false OR applied_run_id IS NULL OR applied_run_id <> id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "dry_run"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "is_null",
        "col": "applied_run_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "applied_run_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "id"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_runs_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_runs_list_id_fkey",
     "sql": "FOREIGN KEY (list_id) REFERENCES requirement_lists (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "list_id"
     ],
     "refTable": "requirement_lists",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_runs_triggered_by_fkey",
     "sql": "FOREIGN KEY (triggered_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who set it off. Null where the system did",
     "enforced": true,
     "columns": [
      "triggered_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_runs_applied_run_id_fkey",
     "sql": "FOREIGN KEY (applied_run_id) REFERENCES requirement_generation_runs (id)  [derived from the column]",
     "note": "For a dry run, the real run that later applied it — so a preview shown and a change made can be tied together",
     "enforced": true,
     "columns": [
      "applied_run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Run 2 on loan 2026-114: trigger permutations_saved, triggered_by Priya in Credit, snapshot showing loan_type changed from heavy_reno to bridge, ruleset_version 7, dry_run true, items_retired 1, items_retained 2 — the preview that told Credit the Draft Budget would stay because the client had already uploaded it.",
   "existing": "",
   "indexes": [
    "loan_id",
    "list_id",
    "triggered_by",
    "applied_run_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_generation_diffs",
   "area": "needs",
   "kind": "audit",
   "relation": "table",
   "purpose": "What happened to each item in each run, and in words — the record that proves nothing was dropped without a reason.",
   "columns": [
    {
     "name": "id",
     "type": "bigint",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier, generated always as identity"
    },
    {
     "name": "run_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_generation_runs",
     "note": "The run"
    },
    {
     "name": "loan_requirement_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "The socket. Null in a dry run for an item that does not exist yet"
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_types",
     "note": "What was being asked for — recorded separately so a dry-run line still reads properly"
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "Which guarantor, where the item fans out"
    },
    {
     "name": "outcome",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "added, kept, reason_added, reason_removed, retired, retained_submitted, retained_touched, retained_manual, amended, blocked"
    },
    {
     "name": "rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "needs_rules",
     "note": "The rule responsible, where one was"
    },
    {
     "name": "explanation",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The sentence a person reads: 'Kept — the client already uploaded it', 'Retired — no rule asks for a construction inspection on a Bridge'"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the line was written"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_generation_diffs_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "requirement_generation_diffs_outcome_check",
     "sql": "CHECK (outcome IN ('added','kept','reason_added','reason_removed','retired','retained_submitted','retained_touched','retained_manual','amended','blocked'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "outcome",
      "values": [
       "added",
       "kept",
       "reason_added",
       "reason_removed",
       "retired",
       "retained_submitted",
       "retained_touched",
       "retained_manual",
       "amended",
       "blocked"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_generation_diffs_explanation_check",
     "sql": "CHECK (explanation <> '') — a diff line with no explanation is the failure mode this table exists to prevent",
     "note": "a diff line with no explanation is the failure mode this table exists to prevent",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "explanation"
      },
      "cmp": "<>",
      "right": {
       "e": "lit",
       "value": ""
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_diffs_run_id_fkey",
     "sql": "FOREIGN KEY (run_id) REFERENCES requirement_generation_runs (id) ON DELETE CASCADE",
     "note": "",
     "enforced": true,
     "columns": [
      "run_id"
     ],
     "refTable": "requirement_generation_runs",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_diffs_loan_requirement_id_fkey",
     "sql": "FOREIGN KEY (loan_requirement_id) REFERENCES loan_requirements (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_requirement_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_diffs_requirement_type_id_fkey",
     "sql": "FOREIGN KEY (requirement_type_id) REFERENCES requirement_types (id)  [derived from the column]",
     "note": "What was being asked for — recorded separately so a dry-run line still reads properly",
     "enforced": true,
     "columns": [
      "requirement_type_id"
     ],
     "refTable": "requirement_types",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_diffs_party_id_fkey",
     "sql": "FOREIGN KEY (party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "Which guarantor, where the item fans out",
     "enforced": true,
     "columns": [
      "party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_generation_diffs_rule_id_fkey",
     "sql": "FOREIGN KEY (rule_id) REFERENCES needs_rules (id)  [derived from the column]",
     "note": "The rule responsible, where one was",
     "enforced": true,
     "columns": [
      "rule_id"
     ],
     "refTable": "needs_rules",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Run 2 writes four lines: (Draft Budget, retained_submitted, 'Kept — the client uploaded this on 11 March'), (Budget Review, retained_touched, 'Kept — the third party has already looked at it'), (Construction Inspection, retired, 'Retired — no rule asks for a construction inspection on a Bridge'), (Track Record, amended, 'Wording unchanged — Bridge is still an RTL product').",
   "existing": "",
   "indexes": [
    "run_id",
    "loan_requirement_id",
    "requirement_type_id",
    "party_id",
    "rule_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_carry_overs",
   "area": "needs",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Prior evidence offered from an earlier loan for the same guarantor — what was matched, how fresh it is, whether it was taken, and the fact that taking it cleared the review decisions.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "target_requirement_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "The socket on this loan the evidence is offered against"
    },
    {
     "name": "source_requirement_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "The socket on the prior loan the evidence came from"
    },
    {
     "name": "source_loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The prior loan, so the offer can say 'on file from loan 2024-031'"
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "The guarantor matched across the two loans"
    },
    {
     "name": "match_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How they were matched — email today, which is the build's choice and remains an open question"
    },
    {
     "name": "match_value_hash",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A hash of the matched value, so the join can be audited without storing the address or the identifier again"
    },
    {
     "name": "source_approved_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the prior copy was approved — the clock the freshness window runs from"
    },
    {
     "name": "validity_days",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The window applied, copied from the catalogue at the moment of the offer so a later catalogue edit cannot rewrite history"
    },
    {
     "name": "expires_on",
     "type": "date",
     "key": "",
     "ref": "",
     "note": "source_approved_at plus validity_days. Staleness is this compared with today at read time, never stored as a flag that would go quietly wrong"
    },
    {
     "name": "offered_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the offer appeared on the item"
    },
    {
     "name": "offered_stale",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether it was already past its window when offered — offered anyway, flagged, because prior evidence is offered and never assumed"
    },
    {
     "name": "accepted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When a person took it"
    },
    {
     "name": "accepted_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who took it — normally the client manager, tailoring the list before the Kick-off"
    },
    {
     "name": "declined_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was passed over"
    },
    {
     "name": "declined_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — 'expired', 'wants a fresh one'"
    },
    {
     "name": "files_copied",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many files came across into the socket"
    },
    {
     "name": "review_states_cleared",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Always true on acceptance, and recorded rather than assumed: the submission is satisfied, every review layer is reset, and the file runs the whole path again"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "requirement_carry_overs_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "unique",
     "name": "requirement_carry_overs_target_requirement_id_source_requirement_id_key",
     "sql": "UNIQUE (target_requirement_id, source_requirement_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "target_requirement_id",
      "source_requirement_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "requirement_carry_overs_match_key_check",
     "sql": "CHECK (match_key IN ('email','party_id','ssn_last4'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "match_key",
      "values": [
       "email",
       "party_id",
       "ssn_last4"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_carry_overs_check",
     "sql": "CHECK (accepted_at IS NULL OR declined_at IS NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "accepted_at"
       },
       {
        "op": "is_null",
        "col": "declined_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "requirement_carry_overs_check1",
     "sql": "CHECK (accepted_at IS NULL OR review_states_cleared = true) — accepting carry-over cannot leave a review decision standing",
     "note": "accepting carry-over cannot leave a review decision standing",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "accepted_at"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "review_states_cleared"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": true
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_carry_overs_target_requirement_id_fkey",
     "sql": "FOREIGN KEY (target_requirement_id) REFERENCES loan_requirements (id)  [derived from the column]",
     "note": "The socket on this loan the evidence is offered against",
     "enforced": true,
     "columns": [
      "target_requirement_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_carry_overs_source_requirement_id_fkey",
     "sql": "FOREIGN KEY (source_requirement_id) REFERENCES loan_requirements (id)  [derived from the column]",
     "note": "The socket on the prior loan the evidence came from",
     "enforced": true,
     "columns": [
      "source_requirement_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_carry_overs_source_loan_id_fkey",
     "sql": "FOREIGN KEY (source_loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The prior loan, so the offer can say 'on file from loan 2024-031'",
     "enforced": true,
     "columns": [
      "source_loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_carry_overs_party_id_fkey",
     "sql": "FOREIGN KEY (party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "The guarantor matched across the two loans",
     "enforced": true,
     "columns": [
      "party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_carry_overs_accepted_by_fkey",
     "sql": "FOREIGN KEY (accepted_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who took it — normally the client manager, tailoring the list before the Kick-off",
     "enforced": true,
     "columns": [
      "accepted_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Tom's driver's licence: source loan 2024-031, matched on email, approved 2026-08-02, validity_days 365, expires_on 2027-08-02, offered_stale false, accepted by Sofia, files_copied 1, review_states_cleared true. His credit report from the same loan is offered too but with offered_stale true — 140 days against a 90-day window — and the client manager declines it with reason 'expired'.",
   "existing": "",
   "indexes": [
    "target_requirement_id",
    "source_requirement_id",
    "source_loan_id",
    "party_id",
    "accepted_by"
   ],
   "triggers": []
  },
  {
   "name": "review_layers",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "The ordered checks a document has to clear on this workflow — submitted, Spreo review, a second internal pass, third-party review — written as rows so a workflow can have two or five of them.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which published workflow version this layer belongs to; a loan reads the version it was created under, so adding a layer never disturbs a loan already in flight"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — submission, spreo, second_internal, third_party, underwriter"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What staff call it on screen"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order the layers run in"
    },
    {
     "name": "owner_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Whose queue an undecided item sits in; empty for the submission layer, which nobody decides"
    },
    {
     "name": "actor_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who records the decision: a staff user (Spreo review), an outside party (Setpoint), or the system (submission)"
    },
    {
     "name": "entry_trigger",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How an item enters this layer: a file arriving, the previous layer approving, a package being released, or a person sending it"
    },
    {
     "name": "auto_decision_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The outcome recorded automatically on entry — this is the column that makes Received automatic on upload, with no second toggle anywhere"
    },
    {
     "name": "note_required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether every decision at this layer must carry a note, including an approval"
    },
    {
     "name": "settles_outstanding",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Clearing this layer is what takes the item off the client manager's outstanding list"
    },
    {
     "name": "clears_on_new_file",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A new file in the socket wipes this layer's decision, so a resubmission genuinely re-enters review"
    },
    {
     "name": "borrower_visible",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether this layer's state may ever be shown to the borrower; false on every layer today"
    },
    {
     "name": "applies_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "A layer that exists only on some loans — a partner who demands a second internal pass"
    },
    {
     "name": "is_optional",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The layer may be skipped without blocking the item"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who asked for it — Dan 31 Jul, Jon's workflow sheet"
    },
    {
     "name": "assumed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Nobody has confirmed this row; the screen says so until they do"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired layers stay for the loans that used them"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "review_layers_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "review_layers_workflow_version_id_ordinal_key",
     "sql": "UNIQUE (workflow_version_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "review_layers_actor_kind_check",
     "sql": "CHECK (actor_kind IN ('user','party','system'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "actor_kind",
      "values": [
       "user",
       "party",
       "system"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "review_layers_entry_trigger_check",
     "sql": "CHECK (entry_trigger IN ('file_arrival','prior_layer_approved','package_release','manual'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "entry_trigger",
      "values": [
       "file_arrival",
       "prior_layer_approved",
       "package_release",
       "manual"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "review_layers_check",
     "sql": "CHECK ((entry_trigger = 'file_arrival') = (auto_decision_key IS NOT NULL)) — a layer entered by a file arriving must say what it records automatically, and no other layer may",
     "note": "a layer entered by a file arriving must say what it records automatically, and no other layer may",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "entry_trigger"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "file_arrival"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "auto_decision_key"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "review_layers_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which published workflow version this layer belongs to; a loan reads the version it was created under, so adding a layer never disturbs a loan already in flight",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "review_layers_owner_role_id_fkey",
     "sql": "FOREIGN KEY (owner_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Whose queue an undecided item sits in; empty for the submission layer, which nobody decides",
     "enforced": true,
     "columns": [
      "owner_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "review_layers_applies_condition_id_fkey",
     "sql": "FOREIGN KEY (applies_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "A layer that exists only on some loans — a partner who demands a second internal pass",
     "enforced": true,
     "columns": [
      "applies_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('spreo', 'Spreo review', ordinal 2, owner_role_id = client_management, actor_kind = 'user', entry_trigger = 'prior_layer_approved', note_required = true, settles_outstanding = false, clears_on_new_file = true, borrower_visible = false, source_note = '01-the-process.md Stage 3'). Ordinal 1 on the same workflow is ('submission', 'Submitted', actor_kind = 'system', entry_trigger = 'file_arrival', auto_decision_key = 'received', owner_role_id = NULL) — Dan's…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "owner_role_id",
    "applies_condition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "review_layer_outcomes",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "The decisions a layer is allowed to record — Approve, Reject, Need Additional — and what each one does to the item next.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "review_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "The layer that offers this decision"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — approved, rejected, need_additional, received"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The word on the button"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order the buttons appear in"
    },
    {
     "name": "semantics",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it does: advance to the next applicable layer, send the item back for a new file, raise a follow-up question under it, or settle it"
    },
    {
     "name": "requires_note",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A note must be typed before this decision is recorded — true on all three outcomes, including Approve"
    },
    {
     "name": "creates_followup",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Need Additional opens a follow-up question under the item rather than creating a new item"
    },
    {
     "name": "clears_downstream",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Recording this wipes any decision a later layer had already made"
    },
    {
     "name": "reopens_submission",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The item goes back to Outstanding for the party, awaiting a replacement file"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the outcome came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "review_layer_outcomes_review_layer_id_key_key",
     "sql": "UNIQUE (review_layer_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "review_layer_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "review_layer_outcomes_semantics_check",
     "sql": "CHECK (semantics IN ('enter','advance','halt_resubmit','halt_followup','settle'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "semantics",
      "values": [
       "enter",
       "advance",
       "halt_resubmit",
       "halt_followup",
       "settle"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "review_layer_outcomes_check",
     "sql": "CHECK (creates_followup = false OR semantics = 'halt_followup')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "creates_followup"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "semantics"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "halt_followup"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "review_layer_outcomes_check1",
     "sql": "CHECK (semantics <> 'enter' OR requires_note = false) — the automatic submission outcome cannot demand a typed note",
     "note": "the automatic submission outcome cannot demand a typed note",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "semantics"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "enter"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "requires_note"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "review_layer_outcomes_review_layer_id_fkey",
     "sql": "FOREIGN KEY (review_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "The layer that offers this decision",
     "enforced": true,
     "columns": [
      "review_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "On the Spreo review layer: ('need_additional', 'Need Additional', semantics = 'halt_followup', requires_note = true, creates_followup = true, clears_downstream = true, reopens_submission = false). Beside it ('approved', 'Approve', semantics = 'advance', requires_note = true) — Jonathan: \"even if it's approved, there could be notes that are important.\" On the submission layer there is exactly one row, ('received', 'Received', semantics = 'enter'…",
   "existing": "",
   "indexes": [
    "review_layer_id"
   ],
   "triggers": []
  },
  {
   "name": "requirement_type_layers",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "Which of the review layers each catalogue item actually goes through, and how it travels to each one — the three columns on Dan's Docs sheet that are still blank.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version this routing belongs to"
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_types",
     "note": "The catalogue item"
    },
    {
     "name": "review_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "A layer this item must clear"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The item cannot settle without clearing this layer"
    },
    {
     "name": "routing",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "It goes the moment the previous layer approves, or it waits for its whole package and travels with it"
    },
    {
     "name": "package_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "package_definitions",
     "note": "Which package it waits for, when routing is by package"
    },
    {
     "name": "applies_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "This layer applies to this item only on some loans — a partner-specific extra review"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order where several rows share an item"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who decided the routing"
    },
    {
     "name": "assumed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Set on every row today, because Dan's Review 1 / External / UW columns are empty and everything currently routes the same way"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "requirement_type_layers_workflow_version_id_requirement_type_id_review_layer_id_key",
     "sql": "UNIQUE (workflow_version_id, requirement_type_id, review_layer_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "requirement_type_id",
      "review_layer_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "requirement_type_layers_routing_check",
     "sql": "CHECK (routing IN ('immediate','package'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "routing",
      "values": [
       "immediate",
       "package"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "requirement_type_layers_check",
     "sql": "CHECK ((routing = 'package') = (package_definition_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "routing"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "package"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "package_definition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "requirement_type_layers_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version this routing belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_type_layers_requirement_type_id_fkey",
     "sql": "FOREIGN KEY (requirement_type_id) REFERENCES requirement_types (id)  [derived from the column]",
     "note": "The catalogue item",
     "enforced": true,
     "columns": [
      "requirement_type_id"
     ],
     "refTable": "requirement_types",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_type_layers_review_layer_id_fkey",
     "sql": "FOREIGN KEY (review_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "A layer this item must clear",
     "enforced": true,
     "columns": [
      "review_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_type_layers_package_definition_id_fkey",
     "sql": "FOREIGN KEY (package_definition_id) REFERENCES package_definitions (id)  [derived from the column]",
     "note": "Which package it waits for, when routing is by package",
     "enforced": true,
     "columns": [
      "package_definition_id"
     ],
     "refTable": "package_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "requirement_type_layers_applies_condition_id_fkey",
     "sql": "FOREIGN KEY (applies_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "This layer applies to this item only on some loans — a partner-specific extra review",
     "enforced": true,
     "columns": [
      "applies_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "The credit report has rows for the submission and Spreo layers and NO ROW for third-party review — Spreo pulls it itself and it never leaves the building. That absence is the whole rule: because the last applicable layer for a credit report is Spreo review, Spreo's approval settles it, and D-036's \"two exceptions, both because they never reach a third party\" stops being an exception in code. The driver's licence, by contrast, carries (third_party, routing…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "requirement_type_id",
    "review_layer_id",
    "package_definition_id",
    "applies_condition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "resubmission_routes",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "Where a replacement file goes back to, decided by which layer asked for it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version"
    },
    {
     "name": "requested_by_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "The layer whose reviewer asked for the new file"
    },
    {
     "name": "returns_to_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "Where the replacement lands"
    },
    {
     "name": "rerun_intermediate_layers",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether the file runs the layers in between again, or skips straight past them"
    },
    {
     "name": "clears_layer_ids",
     "type": "uuid[]",
     "key": "",
     "ref": "",
     "note": "Which layers' decisions are wiped when the new file arrives"
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why the route is what it is, in plain words"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the rule came from"
    },
    {
     "name": "assumed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True on the underwriter route — Jonathan was 99% sure and never confirmed it with Dan"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "resubmission_routes_workflow_version_id_requested_by_layer_id_key",
     "sql": "UNIQUE (workflow_version_id, requested_by_layer_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "requested_by_layer_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "resubmission_routes_check",
     "sql": "CHECK (requested_by_layer_id <> returns_to_layer_id OR rerun_intermediate_layers = false)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "requested_by_layer_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "returns_to_layer_id"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "rerun_intermediate_layers"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "resubmission_routes_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "resubmission_routes_requested_by_layer_id_fkey",
     "sql": "FOREIGN KEY (requested_by_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "The layer whose reviewer asked for the new file",
     "enforced": true,
     "columns": [
      "requested_by_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "resubmission_routes_returns_to_layer_id_fkey",
     "sql": "FOREIGN KEY (returns_to_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "Where the replacement lands",
     "enforced": true,
     "columns": [
      "returns_to_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "(requested_by = underwriter, returns_to = underwriter, rerun_intermediate_layers = false, clears_layer_ids = {underwriter}, note = 'By then the loan is in a sprint — it goes straight back to the underwriter and skips both review gates', assumed = true). The companion row is (requested_by = spreo, returns_to = submission, rerun_intermediate_layers = true, clears_layer_ids = {spreo, third_party}) — Spreo or the third party asked, so the file runs the gates…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "requested_by_layer_id",
    "returns_to_layer_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "document_state_labels",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "One state, two words — what staff call it and what the client is allowed to see it called.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version"
    },
    {
     "name": "audience",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who is reading — internal staff, the borrower, the broker, the third-party reviewer, the capital partner"
    },
    {
     "name": "state_scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Whether this labels a submission state, a layer outcome, or a derived state such as With third party"
    },
    {
     "name": "review_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "Which layer's outcome is being labelled, where the scope is a layer outcome"
    },
    {
     "name": "state_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The internal state being relabelled — not_received, received, approved, rejected, need_additional"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The word this audience sees"
    },
    {
     "name": "visible",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "False means this audience is not told about this state at all; the projection falls back instead"
    },
    {
     "name": "fallback_state_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What to show instead when this state is not visible to this audience"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Sort order on a list grouped by state"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The client's own words, where there are any"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "document_state_labels_workflow_version_id_audience_state_scope_review_layer_id_state_key_key",
     "sql": "UNIQUE NULLS NOT DISTINCT (workflow_version_id, audience, state_scope, review_layer_id, state_key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "audience",
      "state_scope",
      "review_layer_id",
      "state_key"
     ],
     "deferrable": false,
     "nullsNotDistinct": true
    },
    {
     "kind": "check",
     "name": "document_state_labels_audience_check",
     "sql": "CHECK (audience IN ('internal','borrower','broker','third_party','capital_partner'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "audience",
      "values": [
       "internal",
       "borrower",
       "broker",
       "third_party",
       "capital_partner"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_state_labels_state_scope_check",
     "sql": "CHECK (state_scope IN ('submission','layer_outcome','derived'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "state_scope",
      "values": [
       "submission",
       "layer_outcome",
       "derived"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_state_labels_check",
     "sql": "CHECK ((state_scope = 'layer_outcome') = (review_layer_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "state_scope"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "layer_outcome"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "review_layer_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_state_labels_check1",
     "sql": "CHECK (visible = true OR fallback_state_key IS NOT NULL) — a state that is hidden from an audience must say what they see instead, so nothing renders blank",
     "note": "a state that is hidden from an audience must say what they see instead, so nothing renders blank",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "visible"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": true
        }
       },
       {
        "op": "is_not_null",
        "col": "fallback_state_key"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "document_state_labels_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_state_labels_review_layer_id_fkey",
     "sql": "FOREIGN KEY (review_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "Which layer's outcome is being labelled, where the scope is a layer outcome",
     "enforced": true,
     "columns": [
      "review_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "(audience = borrower, state_scope = submission, state_key = 'received', label = 'Under Review', source_note = 'Dan rejected Received: why are you sending them a list if you are saying it has already been received?') and, on the same audience, (state_scope = layer_outcome, review_layer_id = spreo, state_key = 'approved', visible = false, fallback_state_key = 'received') — the borrower never learns an item passed Spreo review but is still sitting with the…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "review_layer_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "package_definitions",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "A named bundle — the sponsor package — that travels to a review layer as one, with the rule for when it is complete enough to go.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — sponsor_package, property_package"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on the Packages view"
    },
    {
     "name": "destination_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "The layer the whole package travels to"
    },
    {
     "name": "release_rule",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "When it goes: when every member is approved by the previous layer, when every member has a file, or only when a person presses send"
    },
    {
     "name": "membership_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "An optional rule that pulls items in automatically, alongside the per-item assignment"
    },
    {
     "name": "transport",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How it physically reaches the reviewer — a Box folder, an API, an email, or a person carrying it"
    },
    {
     "name": "destination_path_pattern",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The folder pattern the reviewer expects, with the loan number merged in"
    },
    {
     "name": "release_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Which role may release the package when the rule is manual"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired packages stay for the loans that used them"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    },
    {
     "name": "assumed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True today — packages are assembled by hand and Dan has not said which items belong to which"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table document_packages",
     "inherited": true
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table document_packages",
     "inherited": true
    },
    {
     "name": "sent_to_third_party_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table document_packages",
     "inherited": true
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table document_packages",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "package_definitions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "package_definitions_release_rule_check",
     "sql": "CHECK (release_rule IN ('all_members_approved','all_members_received','manual'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "release_rule",
      "values": [
       "all_members_approved",
       "all_members_received",
       "manual"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "package_definitions_transport_check",
     "sql": "CHECK (transport IN ('manual','box_folder','api','email'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "transport",
      "values": [
       "manual",
       "box_folder",
       "api",
       "email"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "package_definitions_check",
     "sql": "CHECK (release_rule <> 'manual' OR release_role_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "release_rule"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "manual"
        }
       },
       {
        "op": "is_not_null",
        "col": "release_role_id"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "package_definitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "package_definitions_destination_layer_id_fkey",
     "sql": "FOREIGN KEY (destination_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "The layer the whole package travels to",
     "enforced": true,
     "columns": [
      "destination_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "package_definitions_membership_condition_id_fkey",
     "sql": "FOREIGN KEY (membership_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "An optional rule that pulls items in automatically, alongside the per-item assignment",
     "enforced": true,
     "columns": [
      "membership_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "package_definitions_release_role_id_fkey",
     "sql": "FOREIGN KEY (release_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Which role may release the package when the rule is manual",
     "enforced": true,
     "columns": [
      "release_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('sponsor_package', 'Sponsor package', destination_layer_id = third_party, release_rule = 'all_members_approved', transport = 'box_folder', destination_path_pattern = '{loan_number}/Sponsor', assumed = true). `transport` is the column that answers Q-022 the day Setpoint finally says whether it is a folder structure or an API — a row edit, not a rewrite.",
   "existing": "document_packages",
   "indexes": [
    "workflow_version_id",
    "destination_layer_id",
    "membership_condition_id",
    "release_role_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "document_templates",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "Every artifact the platform produces — the LOI package, a guarantor authorization, the loan checklist, the loan summary, the investor tape — as a catalogue row rather than a code path.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name, matching generated_documents.kind — loi_package, guarantor_authorization, loan_checklist, loan_summary, investor_tape, servicing_tape, loan_docs"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "output_format",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "PDF, Excel, CSV"
    },
    {
     "name": "repeat_by",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "One per loan, or one per guarantor, or one per additional guarantor only"
    },
    {
     "name": "action_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The action that produces it — generate_loi, lightning_docs, servicing_tape — which is also the key the permission and gate tables grant against"
    },
    {
     "name": "precondition_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "What must be true before it may be generated at all — no unresolved No Fly match, the capital partner has approved, the loan is Funded"
    },
    {
     "name": "requires_preview",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The merged values are shown before anything is produced"
    },
    {
     "name": "preview_editable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The person may tweak the merged values in the preview before sending"
    },
    {
     "name": "current_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_template_versions",
     "note": "The published edition new documents are built from"
    },
    {
     "name": "regenerate_policy",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Whether producing it again supersedes the previous one or is refused"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired templates stay for the documents produced under them"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "terms_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "merge_snapshot",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "s3_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "sha256",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "generated_by",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "generated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "sent_message_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    },
    {
     "name": "external_reference_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table generated_documents",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "document_templates_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "document_templates_output_format_check",
     "sql": "CHECK (output_format IN ('pdf','xlsx','csv','docx'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "output_format",
      "values": [
       "pdf",
       "xlsx",
       "csv",
       "docx"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_templates_repeat_by_check",
     "sql": "CHECK (repeat_by IN ('once','guarantor','guarantor_secondary','entity','property'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "repeat_by",
      "values": [
       "once",
       "guarantor",
       "guarantor_secondary",
       "entity",
       "property"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_templates_check",
     "sql": "CHECK (preview_editable = false OR requires_preview = true)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "preview_editable"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "requires_preview"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": true
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "document_templates_regenerate_policy_check",
     "sql": "CHECK (regenerate_policy IN ('supersede','refuse','new_version'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "regenerate_policy",
      "values": [
       "supersede",
       "refuse",
       "new_version"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "document_templates_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_templates_precondition_condition_id_fkey",
     "sql": "FOREIGN KEY (precondition_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "What must be true before it may be generated at all — no unresolved No Fly match, the capital partner has approved, the loan is Funded",
     "enforced": true,
     "columns": [
      "precondition_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_templates_current_version_id_fkey",
     "sql": "FOREIGN KEY (current_version_id) REFERENCES document_template_versions (id)  [derived from the column]",
     "note": "The published edition new documents are built from",
     "enforced": true,
     "columns": [
      "current_version_id"
     ],
     "refTable": "document_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('loi_package', 'LOI package', output_format = 'pdf', repeat_by = 'once', action_key = 'generate_loi', requires_preview = false, precondition_condition_id → 'no unresolved No Fly match on any guarantor'). Beside it ('loan_docs', 'Loan documents', action_key = 'lightning_docs', requires_preview = true, preview_editable = true) — Jonathan's \"it's not just a generate, it's sort of like a merge, view, tweak, and then send\" is two booleans, and…",
   "existing": "generated_documents",
   "indexes": [
    "workflow_version_id",
    "precondition_condition_id",
    "current_version_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "document_template_versions",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "A frozen, published edition of a template — the legal wording exactly as it stood on the day a document was produced under it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "document_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_templates",
     "note": "The template this is an edition of"
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Edition number, counting up"
    },
    {
     "name": "status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Draft, published, or retired"
    },
    {
     "name": "effective_from",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When documents started being produced from this edition"
    },
    {
     "name": "effective_to",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it stopped; empty on the current edition"
    },
    {
     "name": "published_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was published; once set the row can no longer be changed"
    },
    {
     "name": "published_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who published it"
    },
    {
     "name": "legal_approved_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who signed off the wording — Spreo's legal language is reproduced verbatim, so somebody owns it"
    },
    {
     "name": "legal_approved_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When they signed it off"
    },
    {
     "name": "body_sha256",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Checksum over every section's text, so a re-render can be proved identical"
    },
    {
     "name": "change_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What changed against the previous edition, in plain words"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the draft was started"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "document_template_versions_document_template_id_version_key",
     "sql": "UNIQUE (document_template_id, version)",
     "note": "",
     "enforced": true,
     "columns": [
      "document_template_id",
      "version"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "document_template_versions_status_check",
     "sql": "CHECK (status IN ('draft','published','retired'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "status",
      "values": [
       "draft",
       "published",
       "retired"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_template_versions_check",
     "sql": "CHECK ((status = 'published') = (published_at IS NOT NULL AND published_by IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "status"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "published"
       }
      },
      "right": {
       "op": "and",
       "terms": [
        {
         "op": "is_not_null",
         "col": "published_at"
        },
        {
         "op": "is_not_null",
         "col": "published_by"
        }
       ]
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_template_versions_check1",
     "sql": "CHECK (status <> 'published' OR legal_approved_by IS NOT NULL) — no legal text goes live without a named approver",
     "note": "no legal text goes live without a named approver",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "status"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "published"
        }
       },
       {
        "op": "is_not_null",
        "col": "legal_approved_by"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "document_template_versions_check2",
     "sql": "CHECK (effective_to IS NULL OR effective_to > effective_from)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "effective_to"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "effective_to"
        },
        "cmp": ">",
        "right": {
         "e": "col",
         "col": "effective_from"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "document_template_versions_document_template_id_fkey",
     "sql": "FOREIGN KEY (document_template_id) REFERENCES document_templates (id)  [derived from the column]",
     "note": "The template this is an edition of",
     "enforced": true,
     "columns": [
      "document_template_id"
     ],
     "refTable": "document_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_template_versions_published_by_fkey",
     "sql": "FOREIGN KEY (published_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who published it",
     "enforced": true,
     "columns": [
      "published_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_template_versions_legal_approved_by_fkey",
     "sql": "FOREIGN KEY (legal_approved_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who signed off the wording — Spreo's legal language is reproduced verbatim, so somebody owns it",
     "enforced": true,
     "columns": [
      "legal_approved_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "LOI package v4, published 2026-09-02 by Credit, legal_approved_by Dan Frankel, change_note 'Liquidity requirement paragraph re-worded; prepayment penalty wording unchanged'. `generated_documents.template_version_id` already points at exactly this kind of row, so an LOI sent in August can be re-rendered word for word in December even though v5 is live.",
   "existing": "",
   "indexes": [
    "document_template_id",
    "published_by",
    "legal_approved_by"
   ],
   "triggers": []
  },
  {
   "name": "template_sections",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "The ordered parts a generated document is assembled from — for the LOI: the letter, the liquidity requirement, the authorization, and the checklist.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_template_versions",
     "note": "The edition this part belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — loi_letter, liquidity_requirement, auth_purchase, auth_refinance, guarantor_secondary_auth, loan_checklist"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the part is called"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Where it prints in the document"
    },
    {
     "name": "slot_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Groups mutually exclusive variants — the purchase and refinance authorizations share one slot, and exactly one of them may print"
    },
    {
     "name": "body_source",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the text comes from: stored boilerplate, a block of merged values, a live render of another table, an attached file, or a signature page"
    },
    {
     "name": "body_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The boilerplate itself, stored verbatim, with merge tokens in it"
    },
    {
     "name": "derived_source",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which table it renders live from, where the part is derived — the Needs List, the track record, the closing checklist"
    },
    {
     "name": "include_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "When this part is in — transaction type is purchase, the channel is broker"
    },
    {
     "name": "repeat_by",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Printed once, or once per guarantor, or once per guarantor after the first"
    },
    {
     "name": "party_ordinal_min",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The lowest guarantor position this part applies to — 2 for the shorter authorization"
    },
    {
     "name": "party_ordinal_max",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The highest position — 1 where a part is for the primary guarantor only"
    },
    {
     "name": "page_break_before",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Starts its own page rather than being buried inside the previous part"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The document cannot be produced without it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "template_sections_template_version_id_key_key",
     "sql": "UNIQUE (template_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "template_sections_template_version_id_ordinal_key",
     "sql": "UNIQUE (template_version_id, ordinal) DEFERRABLE INITIALLY DEFERRED",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "ordinal"
     ],
     "deferrable": true,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "template_sections_body_source_check",
     "sql": "CHECK (body_source IN ('boilerplate','merge_block','derived_query','attachment','signature_page'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "body_source",
      "values": [
       "boilerplate",
       "merge_block",
       "derived_query",
       "attachment",
       "signature_page"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_sections_check",
     "sql": "CHECK ((body_source = 'boilerplate') = (body_text IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "body_source"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "boilerplate"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "body_text"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_sections_check1",
     "sql": "CHECK ((body_source = 'derived_query') = (derived_source IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "body_source"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "derived_query"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "derived_source"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_sections_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES document_template_versions (id)  [derived from the column]",
     "note": "The edition this part belongs to",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "document_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_sections_include_condition_id_fkey",
     "sql": "FOREIGN KEY (include_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "When this part is in — transaction type is purchase, the channel is broker",
     "enforced": true,
     "columns": [
      "include_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "On LOI package v4, slot_key 'transaction_authorization' holds two rows: ('auth_purchase', include when transaction_type = purchase — asks for escrow contact details and is silent on payoff) and ('auth_refinance', include when transaction_type in (C/O, NCO) — also authorises the current lender to release the Payoff and the VOM). Exactly one may resolve true; zero or two is a refusal rather than a silent pick. Two rows later, ('guarantor_secondary_auth'…",
   "existing": "",
   "indexes": [
    "template_version_id",
    "include_condition_id"
   ],
   "triggers": []
  },
  {
   "name": "merge_variables",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "The 28 values the LOI prints, each with where it comes from and whether the document can be produced without it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_template_versions",
     "note": "The edition that uses it"
    },
    {
     "name": "section_id",
     "type": "uuid",
     "key": "fk",
     "ref": "template_sections",
     "note": "The part it appears in, where it appears in only one"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The token in the boilerplate — loan_amount, prepayment_penalty, liquidity_requirement"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called in the refusal message a person reads"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order the sheet lists them in"
    },
    {
     "name": "resolver_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How the value is found: a field on a record, a calculation, a derived value, a lookup, a constant, or typed by hand at generation"
    },
    {
     "name": "source_entity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which table the field is on — loans, loan_terms, loan_parties, loan_closing"
    },
    {
     "name": "source_field",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which column"
    },
    {
     "name": "expression",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The calculation, where the value is computed"
    },
    {
     "name": "lookup_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which settings or lookup row supplies it"
    },
    {
     "name": "constant_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Fixed wording that never varies"
    },
    {
     "name": "format_mask",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How it prints — currency, percentage to three places, long date"
    },
    {
     "name": "required_to_generate",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Generation is refused while this is empty, and the refusal names it"
    },
    {
     "name": "required_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Required only on some loans — the broker's name matters only on a broker deal"
    },
    {
     "name": "fallback_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What prints when it is genuinely not applicable, rather than leaving a gap"
    },
    {
     "name": "sensitive",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Must be stripped from the merge snapshot shown to anyone without the field-level grant"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance — the LOI Fields sheet"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "merge_variables_template_version_id_key_key",
     "sql": "UNIQUE (template_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "merge_variables_resolver_kind_check",
     "sql": "CHECK (resolver_kind IN ('field','expression','derived','lookup','constant','manual'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "resolver_kind",
      "values": [
       "field",
       "expression",
       "derived",
       "lookup",
       "constant",
       "manual"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "merge_variables_check",
     "sql": "CHECK ((resolver_kind = 'field') = (source_entity IS NOT NULL AND source_field IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "resolver_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "field"
       }
      },
      "right": {
       "op": "and",
       "terms": [
        {
         "op": "is_not_null",
         "col": "source_entity"
        },
        {
         "op": "is_not_null",
         "col": "source_field"
        }
       ]
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "merge_variables_check1",
     "sql": "CHECK ((resolver_kind = 'expression') = (expression IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "resolver_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "expression"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "expression"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "merge_variables_check2",
     "sql": "CHECK ((resolver_kind = 'constant') = (constant_text IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "resolver_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "constant"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "constant_text"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "merge_variables_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES document_template_versions (id)  [derived from the column]",
     "note": "The edition that uses it",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "document_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "merge_variables_section_id_fkey",
     "sql": "FOREIGN KEY (section_id) REFERENCES template_sections (id)  [derived from the column]",
     "note": "The part it appears in, where it appears in only one",
     "enforced": true,
     "columns": [
      "section_id"
     ],
     "refTable": "template_sections",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "merge_variables_required_condition_id_fkey",
     "sql": "FOREIGN KEY (required_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Required only on some loans — the broker's name matters only on a broker deal",
     "enforced": true,
     "columns": [
      "required_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('broker_name', 'Broker name', resolver_kind = 'field', source_entity = 'loan_parties', source_field = 'display_name', required_to_generate = true, required_condition_id → channel = 'broker', fallback_text = NULL). Jonathan's \"(if applicable)\" on the LOI Fields sheet becomes a condition instead of a footnote: on Tom's broker deal an empty broker name refuses the LOI by name, and on a Direct deal the variable is not required at all. Beside it…",
   "existing": "",
   "indexes": [
    "template_version_id",
    "section_id",
    "required_condition_id"
   ],
   "triggers": []
  },
  {
   "name": "signature_routes",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "Who signs which part of a generated document, in what order, and whether it goes by DocuSign or as a PDF signed by hand.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_template_versions",
     "note": "The edition being signed"
    },
    {
     "name": "section_id",
     "type": "uuid",
     "key": "fk",
     "ref": "template_sections",
     "note": "The specific part this signature is against, where the document is signed in parts"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — loi_primary, auth_secondary, entity_signatory"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the signature block is called"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order"
    },
    {
     "name": "signer_selector",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who signs, resolved against the loan at send time — the primary guarantor, each additional guarantor, the entity signatory, the broker, a Spreo officer"
    },
    {
     "name": "party_ordinal_min",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The lowest guarantor position — 2 on the shorter authorization"
    },
    {
     "name": "party_ordinal_max",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The highest position — 1 on the disclosures, which are Guarantor 1 only"
    },
    {
     "name": "routing_order",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order signatures are requested in; equal numbers sign in parallel"
    },
    {
     "name": "channel_default",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "DocuSign, a PDF signed by hand, or the sender's choice at send time"
    },
    {
     "name": "channel_locked",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The sender may not change the channel — for anything that must be electronically executed"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The document is not complete until this signature is in"
    },
    {
     "name": "include_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "A signature required only on some loans"
    },
    {
     "name": "reminder_policy_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which chase schedule applies, resolved in the communications domain"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "signature_routes_template_version_id_key_key",
     "sql": "UNIQUE (template_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "signature_routes_signer_selector_check",
     "sql": "CHECK (signer_selector IN ('guarantor_primary','guarantor_secondary','guarantor_all','entity_signatory','broker','spreo_officer','title','escrow'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "signer_selector",
      "values": [
       "guarantor_primary",
       "guarantor_secondary",
       "guarantor_all",
       "entity_signatory",
       "broker",
       "spreo_officer",
       "title",
       "escrow"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "signature_routes_channel_default_check",
     "sql": "CHECK (channel_default IN ('docusign','pdf_by_hand','either'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "channel_default",
      "values": [
       "docusign",
       "pdf_by_hand",
       "either"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "signature_routes_check",
     "sql": "CHECK (channel_locked = false OR channel_default <> 'either')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "channel_locked"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "channel_default"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "either"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "signature_routes_check1",
     "sql": "CHECK (party_ordinal_min IS NULL OR party_ordinal_max IS NULL OR party_ordinal_min <= party_ordinal_max)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "party_ordinal_min"
       },
       {
        "op": "is_null",
        "col": "party_ordinal_max"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "party_ordinal_min"
        },
        "cmp": "<=",
        "right": {
         "e": "col",
         "col": "party_ordinal_max"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "signature_routes_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES document_template_versions (id)  [derived from the column]",
     "note": "The edition being signed",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "document_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "signature_routes_section_id_fkey",
     "sql": "FOREIGN KEY (section_id) REFERENCES template_sections (id)  [derived from the column]",
     "note": "The specific part this signature is against, where the document is signed in parts",
     "enforced": true,
     "columns": [
      "section_id"
     ],
     "refTable": "template_sections",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "signature_routes_include_condition_id_fkey",
     "sql": "FOREIGN KEY (include_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "A signature required only on some loans",
     "enforced": true,
     "columns": [
      "include_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "On LOI package v4: ('loi_primary', signer_selector = 'guarantor_primary', party_ordinal_max = 1, routing_order = 1, channel_default = 'either', required = true) and ('auth_secondary', signer_selector = 'guarantor_secondary', party_ordinal_min = 2, routing_order = 2, channel_default = 'either'). On the disclosures template, a single route with party_ordinal_max = 1 — which is where the card's \"Primary only\" message for every other guarantor comes from…",
   "existing": "",
   "indexes": [
    "template_version_id",
    "section_id",
    "include_condition_id"
   ],
   "triggers": []
  },
  {
   "name": "export_mappings",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "A field set the platform hands to an outside system — Lightning Docs, the investor tape, the servicing tape — as a named, versioned mapping rather than a function.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The workflow version"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Machine name — lightning_docs, investor_tape, servicing_tape"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "target_system",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who receives it"
    },
    {
     "name": "direction",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Out only, or out then back with generated documents returning"
    },
    {
     "name": "transport",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "An API, a file, an email, or a person carrying it"
    },
    {
     "name": "capital_partner_id",
     "type": "uuid",
     "key": "fk",
     "ref": "capital_partners",
     "note": "A partner-specific variant, where the columns differ by partner"
    },
    {
     "name": "precondition_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "What must be true first — the capital partner has approved, the loan is Funded"
    },
    {
     "name": "requires_preview",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Every merged value is shown before anything is generated"
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Edition, so a mapping change does not rewrite what was already sent"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired mappings stay for the exports made under them"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "export_mappings_workflow_version_id_key_version_key",
     "sql": "UNIQUE (workflow_version_id, key, version)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key",
      "version"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "export_mappings_direction_check",
     "sql": "CHECK (direction IN ('out','out_then_back','in'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "direction",
      "values": [
       "out",
       "out_then_back",
       "in"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "export_mappings_transport_check",
     "sql": "CHECK (transport IN ('api','file','email','manual'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "transport",
      "values": [
       "api",
       "file",
       "email",
       "manual"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "export_mappings_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The workflow version",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "export_mappings_capital_partner_id_fkey",
     "sql": "FOREIGN KEY (capital_partner_id) REFERENCES capital_partners (id)  [derived from the column]",
     "note": "A partner-specific variant, where the columns differ by partner",
     "enforced": true,
     "columns": [
      "capital_partner_id"
     ],
     "refTable": "capital_partners",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "export_mappings_precondition_condition_id_fkey",
     "sql": "FOREIGN KEY (precondition_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "What must be true first — the capital partner has approved, the loan is Funded",
     "enforced": true,
     "columns": [
      "precondition_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('lightning_docs', 'Lightning Docs field set', target_system = 'lightning_docs', direction = 'out_then_back', transport = 'api', requires_preview = true, precondition → an approvals row of kind investor_final with decision approved). The same table carries ('investor_tape', target_system = 'capital_partner', transport = 'email', capital_partner_id = Fortress) — the tape whose seven columns the client named two of, which is now a data gap rather than a…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "capital_partner_id",
    "precondition_condition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "export_mapping_fields",
   "area": "documents",
   "kind": "config",
   "relation": "table",
   "purpose": "One row per field the outside system expects, where the platform finds it, and whether it can actually be set through the integration.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "export_mapping_id",
     "type": "uuid",
     "key": "fk",
     "ref": "export_mappings",
     "note": "The mapping this field belongs to"
    },
    {
     "name": "external_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The name the outside system uses"
    },
    {
     "name": "external_label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called in that system's own interface"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Column order in a tape, field order in a form"
    },
    {
     "name": "source_entity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which table the value comes from — loan_closing, loans, loan_terms, loan_parties"
    },
    {
     "name": "source_field",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which column"
    },
    {
     "name": "expression",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A calculation, where the value is derived rather than stored"
    },
    {
     "name": "transform_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "A named transform — upper case, date as MM/DD/YYYY, rate as basis points"
    },
    {
     "name": "required_to_generate",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Generation is refused while this is empty, and the refusal names it"
    },
    {
     "name": "settable_via_integration",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "False where the outside system will not accept this field and it has to be patched in afterwards"
    },
    {
     "name": "patch_after_generation",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Somebody must set it by hand in the other system once the documents exist"
    },
    {
     "name": "patch_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What to do, in plain words, shown beside the export"
    },
    {
     "name": "sensitive",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Stripped from any preview shown to a role without the field-level grant"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Provenance"
    },
    {
     "name": "assumed",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Nobody has confirmed this row — true on every required flag until Closing names their eight"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "export_mapping_fields_export_mapping_id_external_key_key",
     "sql": "UNIQUE (export_mapping_id, external_key)",
     "note": "",
     "enforced": true,
     "columns": [
      "export_mapping_id",
      "external_key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "export_mapping_fields_check",
     "sql": "CHECK ((source_field IS NOT NULL) <> (expression IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "is_not_null",
       "col": "source_field"
      },
      "right": {
       "op": "is_not_null",
       "col": "expression"
      },
      "negated": true
     }
    },
    {
     "kind": "check",
     "name": "export_mapping_fields_check1",
     "sql": "CHECK (patch_after_generation = false OR settable_via_integration = false)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "patch_after_generation"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "settable_via_integration"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "export_mapping_fields_export_mapping_id_fkey",
     "sql": "FOREIGN KEY (export_mapping_id) REFERENCES export_mappings (id)  [derived from the column]",
     "note": "The mapping this field belongs to",
     "enforced": true,
     "columns": [
      "export_mapping_id"
     ],
     "refTable": "export_mappings",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "('governing_law_county', source_entity = 'loan_closing', source_field = 'governing_law_county', required_to_generate = true, assumed = true) and ('mers_id', required_to_generate = false, settable_via_integration = false, patch_after_generation = true, patch_note = 'Set the MERS ID in Lightning Docs directly once the package exists'). D-034 says eight of the closing fields must be populated before generation and never names which eight…",
   "existing": "",
   "indexes": [
    "export_mapping_id"
   ],
   "triggers": []
  },
  {
   "name": "loan_requirement_layer_states",
   "area": "documents",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Where one item stands in one review layer on one loan — replacing the fixed spreo / third-party / underwriter columns so the number of layers can change.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan, carried for the list queries rather than joined every time"
    },
    {
     "name": "requirement_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_requirements",
     "note": "The socket"
    },
    {
     "name": "review_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "Which layer"
    },
    {
     "name": "state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Not yet entered, waiting for a decision, approved, rejected, or more information needed"
    },
    {
     "name": "round",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Which pass this is — a resubmission starts round 2, and the earlier round stays"
    },
    {
     "name": "entered_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the item arrived in this layer"
    },
    {
     "name": "decided_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When someone decided"
    },
    {
     "name": "decided_by_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The staff member, where staff decided"
    },
    {
     "name": "decided_by_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "The outside reviewer, where Setpoint or the offshore team decided"
    },
    {
     "name": "decision_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_reviews",
     "note": "The decision record, which carries the note"
    },
    {
     "name": "requested_by_layer_id",
     "type": "uuid",
     "key": "fk",
     "ref": "review_layers",
     "note": "Which layer asked for the replacement file, so the resubmission route can be resolved"
    },
    {
     "name": "package_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_packages",
     "note": "The package this item travelled to the layer in, where it did"
    },
    {
     "name": "cleared_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the decision was wiped by a new file"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row last changed"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "loan_requirement_layer_states_requirement_id_review_layer_id_round_key",
     "sql": "UNIQUE (requirement_id, review_layer_id, round)",
     "note": "",
     "enforced": true,
     "columns": [
      "requirement_id",
      "review_layer_id",
      "round"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "loan_requirement_layer_states_state_check",
     "sql": "CHECK (state IN ('not_entered','pending','approved','rejected','need_additional'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "state",
      "values": [
       "not_entered",
       "pending",
       "approved",
       "rejected",
       "need_additional"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_requirement_layer_states_check",
     "sql": "CHECK ((decided_at IS NULL) = (decision_id IS NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "is_null",
       "col": "decided_at"
      },
      "right": {
       "op": "is_null",
       "col": "decision_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_requirement_layer_states_check1",
     "sql": "CHECK (decided_at IS NULL OR decided_by_user_id IS NOT NULL OR decided_by_party_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "decided_at"
       },
       {
        "op": "is_not_null",
        "col": "decided_by_user_id"
       },
       {
        "op": "is_not_null",
        "col": "decided_by_party_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_requirement_layer_states_round_check",
     "sql": "CHECK (round >= 1)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "round"
      },
      "cmp": ">=",
      "right": {
       "e": "lit",
       "value": 1
      }
     }
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan, carried for the list queries rather than joined every time",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_requirement_id_fkey",
     "sql": "FOREIGN KEY (requirement_id) REFERENCES loan_requirements (id)  [derived from the column]",
     "note": "The socket",
     "enforced": true,
     "columns": [
      "requirement_id"
     ],
     "refTable": "loan_requirements",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_review_layer_id_fkey",
     "sql": "FOREIGN KEY (review_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "Which layer",
     "enforced": true,
     "columns": [
      "review_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_decided_by_user_id_fkey",
     "sql": "FOREIGN KEY (decided_by_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "The staff member, where staff decided",
     "enforced": true,
     "columns": [
      "decided_by_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_decided_by_party_id_fkey",
     "sql": "FOREIGN KEY (decided_by_party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "The outside reviewer, where Setpoint or the offshore team decided",
     "enforced": true,
     "columns": [
      "decided_by_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_decision_id_fkey",
     "sql": "FOREIGN KEY (decision_id) REFERENCES document_reviews (id)  [derived from the column]",
     "note": "The decision record, which carries the note",
     "enforced": true,
     "columns": [
      "decision_id"
     ],
     "refTable": "document_reviews",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_requested_by_layer_id_fkey",
     "sql": "FOREIGN KEY (requested_by_layer_id) REFERENCES review_layers (id)  [derived from the column]",
     "note": "Which layer asked for the replacement file, so the resubmission route can be resolved",
     "enforced": true,
     "columns": [
      "requested_by_layer_id"
     ],
     "refTable": "review_layers",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_requirement_layer_states_package_id_fkey",
     "sql": "FOREIGN KEY (package_id) REFERENCES document_packages (id)  [derived from the column]",
     "note": "The package this item travelled to the layer in, where it did",
     "enforced": true,
     "columns": [
      "package_id"
     ],
     "refTable": "document_packages",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Tom's driver's licence on loan 2026-0184: one row for the submission layer (state = approved, round 1, decided automatically the second the file landed), one for Spreo review (state = pending, entered_at the same instant), and one for third-party review (state = not_entered, because the sponsor package has not been released). When Sofia approves at Spreo review, the third-party row stays not_entered until every member of the sponsor package is approved —…",
   "existing": "",
   "indexes": [
    "loan_id",
    "requirement_id",
    "review_layer_id",
    "decided_by_user_id",
    "decided_by_party_id",
    "decision_id",
    "requested_by_layer_id",
    "package_id"
   ],
   "triggers": []
  },
  {
   "name": "document_signatures",
   "area": "documents",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Who has been asked to sign what, and whether they have — per guarantor, whether it went by DocuSign or by hand.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "generated_document_id",
     "type": "uuid",
     "key": "fk",
     "ref": "generated_documents",
     "note": "The document being signed"
    },
    {
     "name": "signature_route_id",
     "type": "uuid",
     "key": "fk",
     "ref": "signature_routes",
     "note": "Which signature block this is"
    },
    {
     "name": "party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "The person signing, resolved from the route's selector at send time"
    },
    {
     "name": "state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Need, sent, signed, declined, or voided"
    },
    {
     "name": "channel",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "How it actually went — DocuSign, or a PDF signed by hand"
    },
    {
     "name": "routing_order",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order this one was requested in, copied from the route so a later config change cannot rewrite history"
    },
    {
     "name": "envelope_reference_id",
     "type": "uuid",
     "key": "fk",
     "ref": "external_references",
     "note": "The DocuSign envelope, where there is one"
    },
    {
     "name": "sent_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it went out"
    },
    {
     "name": "sent_by_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who sent it"
    },
    {
     "name": "signed_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was signed"
    },
    {
     "name": "signed_name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Who signed, as recorded — needed on the by-hand path, where there is no envelope to ask"
    },
    {
     "name": "recorded_by_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The staff member who recorded a by-hand signature on the party's behalf"
    },
    {
     "name": "declined_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why, where a signer declined"
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Anything else worth knowing"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "updated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it last changed"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "document_signatures_generated_document_id_signature_route_id_party_id_key",
     "sql": "UNIQUE (generated_document_id, signature_route_id, party_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "generated_document_id",
      "signature_route_id",
      "party_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "document_signatures_state_check",
     "sql": "CHECK (state IN ('need','sent','signed','declined','voided'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "state",
      "values": [
       "need",
       "sent",
       "signed",
       "declined",
       "voided"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_signatures_channel_check",
     "sql": "CHECK (channel IN ('docusign','pdf_by_hand'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "channel",
      "values": [
       "docusign",
       "pdf_by_hand"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_signatures_check",
     "sql": "CHECK (state <> 'signed' OR signed_at IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "state"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "signed"
        }
       },
       {
        "op": "is_not_null",
        "col": "signed_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "document_signatures_check1",
     "sql": "CHECK (channel <> 'pdf_by_hand' OR state <> 'signed' OR (recorded_by_user_id IS NOT NULL AND signed_name IS NOT NULL)) — a by-hand signature must say who signed and who wrote it down",
     "note": "a by-hand signature must say who signed and who wrote it down",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "channel"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "pdf_by_hand"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "state"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "signed"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "recorded_by_user_id"
         },
         {
          "op": "is_not_null",
          "col": "signed_name"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_generated_document_id_fkey",
     "sql": "FOREIGN KEY (generated_document_id) REFERENCES generated_documents (id)  [derived from the column]",
     "note": "The document being signed",
     "enforced": true,
     "columns": [
      "generated_document_id"
     ],
     "refTable": "generated_documents",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_signature_route_id_fkey",
     "sql": "FOREIGN KEY (signature_route_id) REFERENCES signature_routes (id)  [derived from the column]",
     "note": "Which signature block this is",
     "enforced": true,
     "columns": [
      "signature_route_id"
     ],
     "refTable": "signature_routes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_party_id_fkey",
     "sql": "FOREIGN KEY (party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "The person signing, resolved from the route's selector at send time",
     "enforced": true,
     "columns": [
      "party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_envelope_reference_id_fkey",
     "sql": "FOREIGN KEY (envelope_reference_id) REFERENCES external_references (id)  [derived from the column]",
     "note": "The DocuSign envelope, where there is one",
     "enforced": true,
     "columns": [
      "envelope_reference_id"
     ],
     "refTable": "external_references",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_sent_by_user_id_fkey",
     "sql": "FOREIGN KEY (sent_by_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "Who sent it",
     "enforced": true,
     "columns": [
      "sent_by_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_signatures_recorded_by_user_id_fkey",
     "sql": "FOREIGN KEY (recorded_by_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "The staff member who recorded a by-hand signature on the party's behalf",
     "enforced": true,
     "columns": [
      "recorded_by_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "LOI package for loan 2026-0184: route loi_primary, party Tom, channel docusign, sent 14:02, envelope reference to DocuSign, signed 16:40, signed_name 'Thomas R. Whitfield' returned by the webhook. Maria's secondary authorization on the same document: channel pdf_by_hand, state signed, signed_name 'Maria Lopez', recorded_by_user_id = Sofia — which is exactly the pair of facts the record asks for when the LOI goes out as a PDF: who signed and when.",
   "existing": "",
   "indexes": [
    "loan_id",
    "generated_document_id",
    "signature_route_id",
    "party_id",
    "envelope_reference_id",
    "sent_by_user_id",
    "recorded_by_user_id"
   ],
   "triggers": []
  },
  {
   "name": "document_generation_attempts",
   "area": "documents",
   "kind": "audit",
   "relation": "table",
   "purpose": "Every time somebody pressed Generate — including the times it was refused, and exactly what was missing.",
   "columns": [
    {
     "name": "id",
     "type": "bigint",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier, generated always as identity"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "document_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_templates",
     "note": "Which artifact was asked for"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "document_template_versions",
     "note": "Which edition would have been used"
    },
    {
     "name": "export_mapping_id",
     "type": "uuid",
     "key": "fk",
     "ref": "export_mappings",
     "note": "The mapping, where the attempt was an export rather than a document"
    },
    {
     "name": "action_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "generate_loi, lightning_docs, servicing_tape"
    },
    {
     "name": "attempted_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who pressed it"
    },
    {
     "name": "attempted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "outcome",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Generated, refused, or failed part-way"
    },
    {
     "name": "unresolved",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The merge variables or export fields that were empty, by label — this is what the refusal message is rendered from"
    },
    {
     "name": "blocking_conditions",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The preconditions that were not met, with the values they were judged on — an unresolved No Fly match, no investor approval"
    },
    {
     "name": "generated_document_id",
     "type": "uuid",
     "key": "fk",
     "ref": "generated_documents",
     "note": "What was produced, where it succeeded"
    },
    {
     "name": "idempotency_key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "The same key yields the same result — a double click never produces a second LOI"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties the click to the document, the envelope and the audit rows it caused"
    },
    {
     "name": "request_id",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The request that caused it"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "document_generation_attempts_idempotency_key_key",
     "sql": "UNIQUE (idempotency_key)",
     "note": "",
     "enforced": true,
     "columns": [
      "idempotency_key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "document_generation_attempts_outcome_check",
     "sql": "CHECK (outcome IN ('generated','refused','failed'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "outcome",
      "values": [
       "generated",
       "refused",
       "failed"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_generation_attempts_check",
     "sql": "CHECK ((outcome = 'generated') = (generated_document_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "outcome"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "generated"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "generated_document_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "document_generation_attempts_check1",
     "sql": "CHECK (outcome <> 'refused' OR unresolved IS NOT NULL OR blocking_conditions IS NOT NULL) — a refusal must say what was wrong",
     "note": "a refusal must say what was wrong",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "outcome"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "refused"
        }
       },
       {
        "op": "is_not_null",
        "col": "unresolved"
       },
       {
        "op": "is_not_null",
        "col": "blocking_conditions"
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "document_generation_attempts_append_only",
     "sql": "No UPDATE or DELETE path — append only, like events",
     "note": "append only, like events",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_document_template_id_fkey",
     "sql": "FOREIGN KEY (document_template_id) REFERENCES document_templates (id)  [derived from the column]",
     "note": "Which artifact was asked for",
     "enforced": true,
     "columns": [
      "document_template_id"
     ],
     "refTable": "document_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES document_template_versions (id)  [derived from the column]",
     "note": "Which edition would have been used",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "document_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_export_mapping_id_fkey",
     "sql": "FOREIGN KEY (export_mapping_id) REFERENCES export_mappings (id)  [derived from the column]",
     "note": "The mapping, where the attempt was an export rather than a document",
     "enforced": true,
     "columns": [
      "export_mapping_id"
     ],
     "refTable": "export_mappings",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_attempted_by_fkey",
     "sql": "FOREIGN KEY (attempted_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who pressed it",
     "enforced": true,
     "columns": [
      "attempted_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "document_generation_attempts_generated_document_id_fkey",
     "sql": "FOREIGN KEY (generated_document_id) REFERENCES generated_documents (id)  [derived from the column]",
     "note": "What was produced, where it succeeded",
     "enforced": true,
     "columns": [
      "generated_document_id"
     ],
     "refTable": "generated_documents",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "outcome = 'refused', unresolved = [{\"key\":\"broker_license_number\",\"label\":\"Broker License #\"},{\"key\":\"broker_origination_fee_pct\",\"label\":\"Broker Origination Fee (%)\"}], blocking_conditions = []. The message Credit reads — \"Cannot generate: Broker License # and Broker Origination Fee (%) are empty\" — is rendered from this row rather than assembled in a handler, so the refusal is explainable afterwards and the refusal rate per field is reportable.",
   "existing": "",
   "indexes": [
    "loan_id",
    "document_template_id",
    "template_version_id",
    "export_mapping_id",
    "attempted_by",
    "generated_document_id"
   ],
   "triggers": [
    "append_only"
   ]
  },
  {
   "name": "email_templates",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The named emails in Dan's own words — one row each for the Kick-off Email, the LOI Issue, the Construction Order and the rest — saying which stage each belongs to, who normally sends it, whether the sender types the body or edits a draft or nobody touches it at all, and whether it may ever carry a bcc.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW. Which published workflow this template belongs to, so two workflows can both own a template called kickoff"
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "Machine name — loi_issue, order_budget, needs_list_status. Unique within the workflow version, not globally"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Dan's name for it, exactly as it reads on the Communications tab"
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The stage it belongs to; null for a pure one-off like Request LOE"
    },
    {
     "name": "category",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "approval, order, kickoff, client, vendor, review, closing, automatic — deliberately left as free text scoped to the workflow version, because it only groups the Communications tab and a CHECK here…"
    },
    {
     "name": "send_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW, replaces body_mode. manual = merged subject and an empty body the sender types (the two pre-approval requests); composed = a full editable draft; auto_send = rendered and queued with no human"
    },
    {
     "name": "channel",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "email in Phase 1; portal, sms and chat arrive as new values without a new table"
    },
    {
     "name": "one_off",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Available at any time rather than at a step"
    },
    {
     "name": "on_task_list",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. Dan states both directions explicitly: the LOE request is a one-off and NOT on the task list; the updated closing statement is both"
    },
    {
     "name": "client_facing",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. Drives the validator: a client-facing template may not reference an internal-only merge variable, which is how Buy Rate never leaves the building"
    },
    {
     "name": "allow_bcc",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. False everywhere except order_budget. Makes 'the only bcc in the platform' a declared property the database can hold to, rather than a sentence in a document"
    },
    {
     "name": "requires_outcome",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW. A send that asks for a decision is not finished until somebody records the reply; drives the 'waiting on a reply' queue"
    },
    {
     "name": "idempotency_scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. loan | loan_occasion | loan_party | unlimited. What makes a send unique, so a retry can never send the LOI twice"
    },
    {
     "name": "thread_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which conversation it joins — approval, order, client, vendor, review, internal"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True where the build chose and the client has not confirmed; renders a visible marker on screen"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where this template came from — a transcript line, a workbook row, or us"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    },
    {
     "name": "sender_role_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_templates",
     "inherited": true
    },
    {
     "name": "body_mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_templates",
     "inherited": true
    },
    {
     "name": "moves_status_to_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_templates",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "email_templates_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "unique",
     "name": "email_templates_id_allow_bcc_key",
     "sql": "UNIQUE (id, allow_bcc) — exists only so template_recipient_rules can carry a composite foreign key and refuse a bcc row on a template that does not permit one",
     "note": "exists only so template_recipient_rules can carry a composite foreign key and refuse a bcc row on a template that does not permit one",
     "enforced": true,
     "columns": [
      "id",
      "allow_bcc"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "email_templates_send_mode_check",
     "sql": "CHECK (send_mode IN ('manual','composed','auto_send'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "send_mode",
      "values": [
       "manual",
       "composed",
       "auto_send"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "email_templates_channel_check",
     "sql": "CHECK (channel IN ('email','portal','sms','chat'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "channel",
      "values": [
       "email",
       "portal",
       "sms",
       "chat"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "email_templates_idempotency_scope_check",
     "sql": "CHECK (idempotency_scope IN ('loan','loan_occasion','loan_party','unlimited'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "idempotency_scope",
      "values": [
       "loan",
       "loan_occasion",
       "loan_party",
       "unlimited"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "email_templates_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW. Which published workflow this template belongs to, so two workflows can both own a template called kickoff",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "email_templates_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "The stage it belongs to; null for a pure one-off like Request LOE",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "order_budget · 'Order Budget Scrub or Feasibility' · stage pre_processing · send_mode composed · client_facing false · allow_bcc TRUE · idempotency_scope loan_occasion · source_note 'Dan 2026-07-31, Pre-Processing 1.b' — the one row in the whole workflow with allow_bcc true.",
   "existing": "email_templates",
   "indexes": [
    "workflow_version_id",
    "stage_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "email_template_versions",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The exact wording of a template at a point in time — subject, body and footer as merge documents — so any email that ever went out can be reproduced word for word.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template"
    },
    {
     "name": "version",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "1, 2, 3… never reused"
    },
    {
     "name": "subject_template",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Subject with merge tokens — always carries the property address"
    },
    {
     "name": "body_template",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Body with merge tokens; null when the template's send_mode is manual"
    },
    {
     "name": "footer_template",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. Always carries the loan number and the thread tracking tag; inherited from the workflow version unless overridden here"
    },
    {
     "name": "body_format",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "html | markdown | text"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who authored it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    },
    {
     "name": "validated_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "NEW. When the last clean validation run finished; a version cannot be published without one"
    },
    {
     "name": "published_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this version became the live one"
    },
    {
     "name": "superseded_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "NEW. When a later version replaced it; the rows it produced still point here"
    },
    {
     "name": "change_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW. What changed and why — read on the audit trail beside the sends it produced"
    },
    {
     "name": "recipient_rules",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_template_versions",
     "inherited": true
    },
    {
     "name": "attachment_rules",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_template_versions",
     "inherited": true
    },
    {
     "name": "variants",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table email_template_versions",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "email_template_versions_template_id_version_key",
     "sql": "UNIQUE (template_id, version)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_id",
      "version"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "email_template_versions_check",
     "sql": "CHECK (published_at IS NULL OR validated_at IS NOT NULL) — an unvalidated version cannot go live",
     "note": "an unvalidated version cannot go live",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "published_at"
       },
       {
        "op": "is_not_null",
        "col": "validated_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "email_template_versions_check1",
     "sql": "CHECK (superseded_at IS NULL OR published_at IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "superseded_at"
       },
       {
        "op": "is_not_null",
        "col": "published_at"
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "email_template_versions_declared_trigger",
     "sql": "Trigger: body_template must be NOT NULL unless the parent template's send_mode is 'manual' (cross-table, so it cannot be a CHECK)",
     "note": "",
     "enforced": false,
     "trigger": "declared",
     "reason": "a cross-table trigger the design states in prose"
    },
    {
     "kind": "foreign_key",
     "name": "email_template_versions_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "email_template_versions_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who authored it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loi_issue version 4 · subject 'LOI — {{loan.property_address}}' · footer 'Loan {{loan.loan_number}} · {{thread.tracking_tag}}' · validated_at 2026-09-02 · published_at 2026-09-02. The August LOI that went to a borrower still points at version 3.",
   "existing": "email_template_versions",
   "indexes": [
    "template_id",
    "created_by"
   ],
   "triggers": [
    "declared"
   ]
  },
  {
   "name": "recipient_selectors",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The vocabulary of 'who' — one row per way of naming a recipient from the loan itself (the LO, the client manager, guarantor 1, guarantors 2 and after, the broker, the AMC, the title company), saying where each looks and whether it produces one address or many.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which workflow's vocabulary this belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The token as an author writes it — lo, cm, guarantor1, guarantors_2plus, guarantors, broker, title, escrow, legal, insurance, amc, budget_vendor, appraiser, internal_underwrite, current_lender…"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on the compose form — 'Guarantors 2 and after'"
    },
    {
     "name": "source_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where it looks: staff_seat (loan_assignments), staff_role (user_roles), loan_party_role (loan_parties), capital_partner_list, settings_address, acting_user, portal_party"
    },
    {
     "name": "seat",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For staff_seat — loan_officer, client_manager, credit, closing"
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "For staff_role — internal_underwrite, management"
    },
    {
     "name": "party_role",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For loan_party_role — guarantor, broker, amc, title, escrow, legal, insurance, budget_vendor, current_lender, servicer"
    },
    {
     "name": "ordinal_from",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Where the fan-out starts — 1 for guarantor1, 2 for guarantors_2plus, null for all"
    },
    {
     "name": "ordinal_to",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Where it stops — 1 for guarantor1, null for open-ended"
    },
    {
     "name": "primary_only",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Guarantor 1 by the is_primary flag rather than by ordinal, for the Disclosures case"
    },
    {
     "name": "fans_out",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "One address, or one row per matching party — the whole answer to 'N guarantors and N contacts of a type'"
    },
    {
     "name": "settings_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For settings_address — the configured flood vendor, the configured internal approvers, the configured investor"
    },
    {
     "name": "required_by_default",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Whether a rule using this selector blocks the send when it resolves to nothing, unless the rule says otherwise"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the token came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "recipient_selectors_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "recipient_selectors_check",
     "sql": "CHECK (ordinal_from IS NULL OR ordinal_to IS NULL OR ordinal_to >= ordinal_from)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "ordinal_from"
       },
       {
        "op": "is_null",
        "col": "ordinal_to"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "ordinal_to"
        },
        "cmp": ">=",
        "right": {
         "e": "col",
         "col": "ordinal_from"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "recipient_selectors_check1",
     "sql": "CHECK ((source_kind = 'staff_seat') = (seat IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "staff_seat"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "seat"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "recipient_selectors_check2",
     "sql": "CHECK ((source_kind = 'staff_role') = (role_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "staff_role"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "role_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "recipient_selectors_check3",
     "sql": "CHECK ((source_kind = 'loan_party_role') = (party_role IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "loan_party_role"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "party_role"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "recipient_selectors_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which workflow's vocabulary this belongs to",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "recipient_selectors_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "For staff_role — internal_underwrite, management",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "guarantors_2plus · source_kind loan_party_role · party_role guarantor · ordinal_from 2 · ordinal_to null · fans_out true — 'Guarantors 2 and after, one address each'. Beside it: guarantor1 · ordinal_from 1 · ordinal_to 1 · primary_only true · fans_out false, and title · party_role title · fans_out true, which is how a title company with three agents produces three recipients.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "role_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "template_recipient_rules",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "Who each email goes to, as rows rather than typed addresses: one row per to, cc or bcc slot, naming a selector, the condition under which it applies, whether an address that cannot be found stops the send, and — for the two flows the client was absolute about — who must be excluded.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_template_versions",
     "note": "The version these recipients belong to"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "Carried down from the version so the bcc constraint below can be declared rather than coded"
    },
    {
     "name": "allows_bcc",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A copy of the template's allow_bcc, held here only to make the composite foreign key work"
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "to, cc or bcc"
    },
    {
     "name": "selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "recipient_selectors",
     "note": "Which selector resolves this slot"
    },
    {
     "name": "mode",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "include, or exclude — exclude subtracts parties another rule would have added, which is how findings never reach the client and the appraisal invoice link never reaches the borrower"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "When this rule applies — the broker row only fires when the channel is Broker"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order addresses appear in the compose form"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True: an unresolved address refuses the send. False: it is reported in the compose form and the send may proceed"
    },
    {
     "name": "fallback_selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "recipient_selectors",
     "note": "NEW. Used when the first selector resolves to nothing — the answer to the invoice link addressed to a client manager who is not assigned until the next status"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True where nobody has said who the recipient is — Order Flood"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the rule came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "template_recipient_rules_template_version_id_kind_selector_id_mode_key",
     "sql": "UNIQUE (template_version_id, kind, selector_id, mode)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "kind",
      "selector_id",
      "mode"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "template_recipient_rules_kind_check",
     "sql": "CHECK (kind IN ('to','cc','bcc'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "to",
       "cc",
       "bcc"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_recipient_rules_mode_check",
     "sql": "CHECK (mode IN ('include','exclude'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "mode",
      "values": [
       "include",
       "exclude"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_recipient_rules_check",
     "sql": "CHECK (kind <> 'bcc' OR allows_bcc) — with the composite foreign key below, the database refuses a bcc on any template not declared to carry one",
     "note": "with the composite foreign key below, the database refuses a bcc on any template not declared to carry one",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "kind"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "bcc"
        }
       },
       {
        "op": "bool_col",
        "col": "allows_bcc",
        "negated": false
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_recipient_rules_template_id_allows_bcc_fkey",
     "sql": "FOREIGN KEY (template_id, allows_bcc) REFERENCES email_templates (id, allow_bcc)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_id",
      "allows_bcc"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id",
      "allow_bcc"
     ],
     "composite": true
    },
    {
     "kind": "foreign_key",
     "name": "template_recipient_rules_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES email_template_versions (id)  [derived from the column]",
     "note": "The version these recipients belong to",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "email_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_recipient_rules_selector_id_fkey",
     "sql": "FOREIGN KEY (selector_id) REFERENCES recipient_selectors (id)  [derived from the column]",
     "note": "Which selector resolves this slot",
     "enforced": true,
     "columns": [
      "selector_id"
     ],
     "refTable": "recipient_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_recipient_rules_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "When this rule applies — the broker row only fires when the channel is Broker",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_recipient_rules_fallback_selector_id_fkey",
     "sql": "FOREIGN KEY (fallback_selector_id) REFERENCES recipient_selectors (id)  [derived from the column]",
     "note": "NEW. Used when the first selector resolves to nothing — the answer to the invoice link addressed to a client manager who is not assigned until the next status",
     "enforced": true,
     "columns": [
      "fallback_selector_id"
     ],
     "refTable": "recipient_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loi_issue version 4: (to, guarantor1, include, required) · (to, broker, include, condition loan.channel = 'broker', not required) · (cc, lo, include, required). order_budget version 3: (to, budget_vendor, include, required) · (bcc, lo, include, required) — the only bcc row in the workflow, and the only one the composite key will accept. internal_findings version 2 carries (exclude, guarantor1) and (exclude, broker) so no future edit can send findings to a…",
   "existing": "",
   "indexes": [
    "template_version_id",
    "template_id",
    "selector_id",
    "condition_id",
    "fallback_selector_id"
   ],
   "triggers": []
  },
  {
   "name": "template_sender_rules",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "Who the email goes out as — normally a role, but for the Final Approval request a named principal when the capital source is Fortress and Client Management otherwise, which is the client's own 'ability to set who sends'.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Rules are tried in this order; the first matching one wins"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "When this sender applies; null on the one unconditional fallback row"
    },
    {
     "name": "sender_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "role | named_user | on_behalf_of_role | shared_mailbox"
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "For role and on_behalf_of_role"
    },
    {
     "name": "user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "For named_user — the principal who requests from Fortress"
    },
    {
     "name": "mailbox_address",
     "type": "citext",
     "key": "",
     "ref": "",
     "note": "For shared_mailbox"
    },
    {
     "name": "send_as",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "acting_user (lands in the sender's own Sent items through Microsoft 365), role_mailbox, or shared_mailbox"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the rule came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "template_sender_rules_template_id_ordinal_key",
     "sql": "UNIQUE (template_id, ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_id",
      "ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "template_sender_rules_sender_kind_check",
     "sql": "CHECK (sender_kind IN ('role','named_user','on_behalf_of_role','shared_mailbox'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "sender_kind",
      "values": [
       "role",
       "named_user",
       "on_behalf_of_role",
       "shared_mailbox"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_sender_rules_check",
     "sql": "CHECK ((sender_kind IN ('role','on_behalf_of_role')) = (role_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "in",
       "col": "sender_kind",
       "values": [
        "role",
        "on_behalf_of_role"
       ],
       "negated": false
      },
      "right": {
       "op": "is_not_null",
       "col": "role_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_sender_rules_check1",
     "sql": "CHECK ((sender_kind = 'named_user') = (user_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "sender_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "named_user"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "user_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_sender_rules_check2",
     "sql": "CHECK ((sender_kind = 'shared_mailbox') = (mailbox_address IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "sender_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "shared_mailbox"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "mailbox_address"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_sender_rules_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_sender_rules_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "When this sender applies; null on the one unconditional fallback row",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_sender_rules_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "For role and on_behalf_of_role",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_sender_rules_user_id_fkey",
     "sql": "FOREIGN KEY (user_id) REFERENCES users (id)  [derived from the column]",
     "note": "For named_user — the principal who requests from Fortress",
     "enforced": true,
     "columns": [
      "user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Final Approval: ordinal 10 · condition loan.capital_source = 'Fortress' · sender_kind named_user · the principal · send_as acting_user; ordinal 99 · condition null · sender_kind role · client_management. needs_list_status: one row, sender_kind on_behalf_of_role, role credit — the recurring list goes out on Credit's behalf, not from whoever set the schedule.",
   "existing": "",
   "indexes": [
    "template_id",
    "condition_id",
    "role_id",
    "user_id"
   ],
   "triggers": []
  },
  {
   "name": "template_merge_refs",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "Every token a template version actually mentions, extracted when it is saved, so the platform can refuse to publish an email that references a field nobody has, and can answer 'which emails break if we rename this' before anyone renames it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_template_versions",
     "note": "The version"
    },
    {
     "name": "variant_id",
     "type": "uuid",
     "key": "fk",
     "ref": "",
     "note": "Null when the token is in the base subject or body"
    },
    {
     "name": "location",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "subject | body | footer"
    },
    {
     "name": "token_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Exactly as written, including a typo — that is the point"
    },
    {
     "name": "merge_variable_id",
     "type": "uuid",
     "key": "fk",
     "ref": "merge_variables",
     "note": "The catalogue row it resolved to; null when it resolved to nothing"
    },
    {
     "name": "resolved",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "False means the token names something that does not exist"
    },
    {
     "name": "occurrences",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many times it appears"
    },
    {
     "name": "extracted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the parse ran"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "template_merge_refs_location_check",
     "sql": "CHECK (location IN ('subject','body','footer'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "location",
      "values": [
       "subject",
       "body",
       "footer"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_merge_refs_check",
     "sql": "CHECK (resolved = (merge_variable_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "bool_col",
       "col": "resolved",
       "negated": false
      },
      "right": {
       "op": "is_not_null",
       "col": "merge_variable_id"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_merge_refs_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES email_template_versions (id)  [derived from the column]",
     "note": "The version",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "email_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_merge_refs_variant_id_fkey",
     "sql": "FOREIGN KEY (variant_id) REFERENCES ? (id)  [derived from the column]",
     "note": "Null when the token is in the base subject or body",
     "enforced": false,
     "reason": "the design marks this column as a foreign key but does not say what it references",
     "columns": [
      "variant_id"
     ],
     "refTable": "",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_merge_refs_merge_variable_id_fkey",
     "sql": "FOREIGN KEY (merge_variable_id) REFERENCES merge_variables (id)  [derived from the column]",
     "note": "The catalogue row it resolved to; null when it resolved to nothing",
     "enforced": true,
     "columns": [
      "merge_variable_id"
     ],
     "refTable": "merge_variables",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loi_issue version 4 has 28 rows, one per merge variable the letter needs, all resolved. During authoring a 29th row appeared — token_text 'sponsor.fico', resolved false — because the field is called Minimum FICO; the version could not be published until it was fixed, and the error named the token.",
   "existing": "",
   "indexes": [
    "template_version_id",
    "variant_id",
    "merge_variable_id"
   ],
   "triggers": []
  },
  {
   "name": "template_attachment_rules",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "What travels with the email — a generated document such as the LOI package, a per-guarantor document such as the short authorization, or a selection of files taken straight off the Needs List — and which of them are already ticked when the sender opens the form.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_template_versions",
     "note": "The version"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "The order attachments are listed"
    },
    {
     "name": "source_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "generated_document | needs_list_selection | requirement_type | portal_link | hand_picked"
    },
    {
     "name": "generated_document_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "loi_package, loan_checklist, loan_summary, investor_tape, servicing_tape, loan_docs"
    },
    {
     "name": "requirement_type_id",
     "type": "uuid",
     "key": "fk",
     "ref": "requirement_types",
     "note": "For a single named catalogue item — the guarantor authorization"
    },
    {
     "name": "selection_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "For needs_list_selection — which rows of this loan's Needs List qualify, e.g. every item Spreo has approved, or every borrower-facing item"
    },
    {
     "name": "fan_out_selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "recipient_selectors",
     "note": "Produces one attachment per party — the short authorization for each of guarantors 2 and after, the portal link for each guarantor"
    },
    {
     "name": "auto_select",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Ticked when the compose form opens"
    },
    {
     "name": "removable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "May the sender untick it — false on the LOI package, true on the checklist items Credit prunes at the One Send"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The send is refused if it resolves to nothing"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "When this attachment applies at all"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the rule came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "template_attachment_rules_template_version_id_ordinal_key",
     "sql": "UNIQUE (template_version_id, ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_version_id",
      "ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "template_attachment_rules_source_kind_check",
     "sql": "CHECK (source_kind IN ('generated_document','needs_list_selection','requirement_type','portal_link','hand_picked'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "source_kind",
      "values": [
       "generated_document",
       "needs_list_selection",
       "requirement_type",
       "portal_link",
       "hand_picked"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_attachment_rules_check",
     "sql": "CHECK ((source_kind = 'generated_document') = (generated_document_kind IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "generated_document"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "generated_document_kind"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_attachment_rules_check1",
     "sql": "CHECK ((source_kind = 'requirement_type') = (requirement_type_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "requirement_type"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "requirement_type_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_attachment_rules_check2",
     "sql": "CHECK ((source_kind = 'needs_list_selection') = (selection_condition_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "source_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "needs_list_selection"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "selection_condition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_attachment_rules_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES email_template_versions (id)  [derived from the column]",
     "note": "The version",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "email_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_attachment_rules_requirement_type_id_fkey",
     "sql": "FOREIGN KEY (requirement_type_id) REFERENCES requirement_types (id)  [derived from the column]",
     "note": "For a single named catalogue item — the guarantor authorization",
     "enforced": true,
     "columns": [
      "requirement_type_id"
     ],
     "refTable": "requirement_types",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_attachment_rules_selection_condition_id_fkey",
     "sql": "FOREIGN KEY (selection_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "For needs_list_selection — which rows of this loan's Needs List qualify, e.g. every item Spreo has approved, or every borrower-facing item",
     "enforced": true,
     "columns": [
      "selection_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_attachment_rules_fan_out_selector_id_fkey",
     "sql": "FOREIGN KEY (fan_out_selector_id) REFERENCES recipient_selectors (id)  [derived from the column]",
     "note": "Produces one attachment per party — the short authorization for each of guarantors 2 and after, the portal link for each guarantor",
     "enforced": true,
     "columns": [
      "fan_out_selector_id"
     ],
     "refTable": "recipient_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_attachment_rules_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "When this attachment applies at all",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "internal_review version 3: ordinal 1 generated_document loan_summary (required, not removable); ordinal 2 needs_list_selection with selection_condition 'spreo_state = approved' and auto_select true — every file Spreo has cleared goes with the package without anyone picking them; ordinal 3 hand_picked. kickoff version 2: ordinal 1 portal_link fanned out by the guarantors selector, so Tom and Maria each get their own link and neither gets the other's.",
   "existing": "",
   "indexes": [
    "template_version_id",
    "requirement_type_id",
    "selection_condition_id",
    "fan_out_selector_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "template_outcomes",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The answers a send can come back with — approved, not approved, signed, items requested, conditionally approved, feedback requested — so a person recording a reply picks from a list rather than typing, and a decision button in the email has something to record.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template this answer belongs to"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "approved, not_approved, signed, items_requested, conditional, feedback"
    },
    {
     "name": "label",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What the button or the picker says"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Display order"
    },
    {
     "name": "requires_note",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A note before anything is recorded"
    },
    {
     "name": "decision_button",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The recipient clicks rather than types — Dan's test is that it works from a phone"
    },
    {
     "name": "token_ttl_hours",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How long the tokenised link in the email stays live"
    },
    {
     "name": "is_negative",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Marks the declining answer, so the interface can colour it and reporting can count it"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "template_outcomes_template_id_key_key",
     "sql": "UNIQUE (template_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "template_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "template_outcomes_check",
     "sql": "CHECK (decision_button = false OR token_ttl_hours IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "decision_button"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "is_not_null",
        "col": "token_ttl_hours"
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "template_outcomes_outcome_required",
     "sql": "Trigger: a template with requires_outcome = true must have at least one active outcome row",
     "note": "",
     "enforced": true,
     "trigger": "outcome_required"
    },
    {
     "kind": "foreign_key",
     "name": "template_outcomes_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template this answer belongs to",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "pre_approval_investor → approved and not_approved (is_negative). investor_submission → approved, conditional, feedback. loi_issue → one outcome, signed, decision_button true, token_ttl_hours 336.",
   "existing": "",
   "indexes": [
    "template_id"
   ],
   "triggers": [
    "outcome_required"
   ]
  },
  {
   "name": "template_effects",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "What a send or a recorded reply actually does to the loan — moves the status, stamps a date, releases the Needs List to the borrower, starts the recurring email — written once in a single table so that sending and replying are visibly two halves of the same mechanism.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_template_versions",
     "note": "Null for an effect that survives re-wording; set when the effect belongs to one version only"
    },
    {
     "name": "fires_on",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "send | outcome | schedule_run | delivery_failure — the two directions the record cares about are send and outcome"
    },
    {
     "name": "outcome_id",
     "type": "uuid",
     "key": "fk",
     "ref": "template_outcomes",
     "note": "Which answer fires it; required when fires_on is outcome"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Effects run in this order, inside the same transaction as the message"
    },
    {
     "name": "effect_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "transition | stamp_field | release_needs_list | start_schedule | stop_schedule | open_vendor_order | record_approval | notify"
    },
    {
     "name": "transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "For transition — the move, which still runs the ordinary legality, permission and gate checks"
    },
    {
     "name": "field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "For stamp_field — Kick-Off Email Time/Date, LOI Issue Date/Time"
    },
    {
     "name": "schedule_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "schedule_definitions",
     "note": "For start_schedule and stop_schedule"
    },
    {
     "name": "notification_rule_id",
     "type": "uuid",
     "key": "fk",
     "ref": "notification_rules",
     "note": "For notify — an in-app alert, never a second email"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "When the effect applies"
    },
    {
     "name": "required",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "If this effect is refused, the whole send rolls back"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the effect came from"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "template_effects_fires_on_check",
     "sql": "CHECK (fires_on IN ('send','outcome','schedule_run','delivery_failure'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "fires_on",
      "values": [
       "send",
       "outcome",
       "schedule_run",
       "delivery_failure"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_effects_check",
     "sql": "CHECK ((fires_on = 'outcome') = (outcome_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "fires_on"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "outcome"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "outcome_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_effects_effect_kind_check",
     "sql": "CHECK (effect_kind IN ('transition','stamp_field','release_needs_list','start_schedule','stop_schedule','open_vendor_order','record_approval','notify'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "effect_kind",
      "values": [
       "transition",
       "stamp_field",
       "release_needs_list",
       "start_schedule",
       "stop_schedule",
       "open_vendor_order",
       "record_approval",
       "notify"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_effects_check1",
     "sql": "CHECK ((effect_kind = 'transition') = (transition_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "effect_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "transition"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "transition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_effects_check2",
     "sql": "CHECK ((effect_kind = 'stamp_field') = (field_definition_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "effect_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "stamp_field"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "field_definition_id"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES email_template_versions (id)  [derived from the column]",
     "note": "Null for an effect that survives re-wording; set when the effect belongs to one version only",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "email_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_outcome_id_fkey",
     "sql": "FOREIGN KEY (outcome_id) REFERENCES template_outcomes (id)  [derived from the column]",
     "note": "Which answer fires it; required when fires_on is outcome",
     "enforced": true,
     "columns": [
      "outcome_id"
     ],
     "refTable": "template_outcomes",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_transition_id_fkey",
     "sql": "FOREIGN KEY (transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "For transition — the move, which still runs the ordinary legality, permission and gate checks",
     "enforced": true,
     "columns": [
      "transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_field_definition_id_fkey",
     "sql": "FOREIGN KEY (field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "For stamp_field — Kick-Off Email Time/Date, LOI Issue Date/Time",
     "enforced": true,
     "columns": [
      "field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_schedule_definition_id_fkey",
     "sql": "FOREIGN KEY (schedule_definition_id) REFERENCES schedule_definitions (id)  [derived from the column]",
     "note": "For start_schedule and stop_schedule",
     "enforced": true,
     "columns": [
      "schedule_definition_id"
     ],
     "refTable": "schedule_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_notification_rule_id_fkey",
     "sql": "FOREIGN KEY (notification_rule_id) REFERENCES notification_rules (id)  [derived from the column]",
     "note": "For notify — an in-app alert, never a second email",
     "enforced": true,
     "columns": [
      "notification_rule_id"
     ],
     "refTable": "notification_rules",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_effects_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "When the effect applies",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loi_issue: (fires_on send, ordinal 1, transition → LOI Issued, required) and (fires_on send, ordinal 2, stamp_field loi_issue_dt); then (fires_on outcome, outcome signed, ordinal 1, transition → LOI Signed) and (fires_on outcome, outcome signed, ordinal 2, stamp_field loi_signed_date). kickoff: (send, release_needs_list), (send, stamp_field kickoff_email_dt), (send, start_schedule needs_list_status). Sending moves it; recording the reply moves it again…",
   "existing": "",
   "indexes": [
    "template_id",
    "template_version_id",
    "outcome_id",
    "transition_id",
    "field_definition_id",
    "schedule_definition_id",
    "notification_rule_id",
    "condition_id"
   ],
   "triggers": []
  },
  {
   "name": "trigger_definitions",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The chasing emails — the six that follow the appraiser and the budget vendor, plus any that fire when a loan enters a status — each saying what it watches, how long after or before, how often it may repeat, and how it is counted so it cannot chase the same thing twice.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which workflow"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "appraisal_invoice_unpaid, inspection_confirmation, appraiser_needs_outstanding, delivery_check_in, budget_needs_outstanding, budget_delivery_check_in"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on the Communications tab"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "What it sends"
    },
    {
     "name": "subject_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it watches — vendor_order, loan, loan_requirement, approval, loan_status, signature. The first covers the six vendor triggers; loan_status covers a send on entering a stage"
    },
    {
     "name": "vendor_order_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "appraisal, budget_review, title, escrow, legal, flood, insurance — no longer a two-value CHECK"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "What must be true — the invoice is unpaid, the needs are still outstanding"
    },
    {
     "name": "anchor_field_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "field_definitions",
     "note": "The date it measures from or to — invoice sent, inspection scheduled, promised delivery"
    },
    {
     "name": "offset_hours",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "48, or 24"
    },
    {
     "name": "offset_direction",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "after or before — 48 hours after the invoice went, 48 hours before promised delivery"
    },
    {
     "name": "fire_scope",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "once_per_loan | once_per_subject | once_per_subject_per_occurrence | repeating — how a firing is counted, and therefore what 'it already fired' means"
    },
    {
     "name": "repeat_hours",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "For repeating — fire again after this long while still true"
    },
    {
     "name": "min_gap_hours",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Chasing, not harassing — no more than one of each per loan in this window"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True on all six today: the client said he would send the definitive list and has not, and even the count of six is not his word"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where it came from"
    },
    {
     "name": "applies_to_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table triggers",
     "inherited": true
    },
    {
     "name": "condition",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Inherited from the Phase 1 table triggers",
     "inherited": true
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "trigger_definitions_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "trigger_definitions_subject_kind_check",
     "sql": "CHECK (subject_kind IN ('vendor_order','loan','loan_requirement','approval','loan_status','signature'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "subject_kind",
      "values": [
       "vendor_order",
       "loan",
       "loan_requirement",
       "approval",
       "loan_status",
       "signature"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "trigger_definitions_check",
     "sql": "CHECK ((subject_kind = 'vendor_order') OR vendor_order_kind IS NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "subject_kind"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "vendor_order"
        }
       },
       {
        "op": "is_null",
        "col": "vendor_order_kind"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "trigger_definitions_fire_scope_check",
     "sql": "CHECK (fire_scope IN ('once_per_loan','once_per_subject','once_per_subject_per_occurrence','repeating'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "fire_scope",
      "values": [
       "once_per_loan",
       "once_per_subject",
       "once_per_subject_per_occurrence",
       "repeating"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "trigger_definitions_check1",
     "sql": "CHECK ((fire_scope = 'repeating') = (repeat_hours IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "fire_scope"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "repeating"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "repeat_hours"
      },
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "trigger_definitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which workflow",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "trigger_definitions_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "What it sends",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "trigger_definitions_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "What must be true — the invoice is unpaid, the needs are still outstanding",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "trigger_definitions_anchor_field_definition_id_fkey",
     "sql": "FOREIGN KEY (anchor_field_definition_id) REFERENCES field_definitions (id)  [derived from the column]",
     "note": "The date it measures from or to — invoice sent, inspection scheduled, promised delivery",
     "enforced": true,
     "columns": [
      "anchor_field_definition_id"
     ],
     "refTable": "field_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "appraisal_invoice_unpaid · template appraisal_invoice_request · subject_kind vendor_order · vendor_order_kind appraisal · anchor = the invoice-sent date · offset 48 after · condition 'invoice paid date is empty' · fire_scope once_per_subject · min_gap_hours 48 · is_assumption true. Beside it a status-change trigger: approved_terms_on_investor_approval · subject_kind loan_status · condition 'status = Approved' · fire_scope once_per_loan.",
   "existing": "triggers",
   "indexes": [
    "workflow_version_id",
    "template_id",
    "condition_id",
    "anchor_field_definition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "schedule_definitions",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "The recurring Needs List email as a workflow setting rather than a habit — its default Monday, Wednesday and Friday at eight, what starts it, what stops it, and the rule that a loan with nothing outstanding gets no email at all.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which workflow"
    },
    {
     "name": "template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "The template that goes out on the schedule"
    },
    {
     "name": "default_cadence",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "daily | workdays | weekly_days — the three shapes the client named"
    },
    {
     "name": "default_days_of_week",
     "type": "smallint[]",
     "key": "",
     "ref": "",
     "note": "0–6 when weekly_days; {1,3,5} is Mon/Wed/Fri"
    },
    {
     "name": "default_send_time",
     "type": "time",
     "key": "",
     "ref": "",
     "note": "08:00"
    },
    {
     "name": "default_timezone",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "America/Los_Angeles"
    },
    {
     "name": "start_event_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "template_sent | status_reached | manual — the recurring list starts when the Kick-off Email goes, not when the loan is created"
    },
    {
     "name": "start_template_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_templates",
     "note": "For template_sent"
    },
    {
     "name": "start_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "For status_reached"
    },
    {
     "name": "stop_event_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "status_reached | manual | never"
    },
    {
     "name": "stop_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "For stop on status_reached"
    },
    {
     "name": "suppress_when_empty",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Nothing outstanding, no email — and no record anywhere that anything was late"
    },
    {
     "name": "per_loan_editable",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "May a client manager change the cadence on one loan"
    },
    {
     "name": "editable_by_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "Who may change it"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where the default came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "schedule_definitions_workflow_version_id_template_id_key",
     "sql": "UNIQUE (workflow_version_id, template_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "template_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "schedule_definitions_default_cadence_check",
     "sql": "CHECK (default_cadence IN ('daily','workdays','weekly_days'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "default_cadence",
      "values": [
       "daily",
       "workdays",
       "weekly_days"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "schedule_definitions_check",
     "sql": "CHECK ((default_cadence = 'weekly_days') = (default_days_of_week IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "default_cadence"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "weekly_days"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "default_days_of_week"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "schedule_definitions_check1",
     "sql": "CHECK (default_days_of_week IS NULL OR (array_length(default_days_of_week,1) BETWEEN 1 AND 7 AND default_days_of_week <@ ARRAY[0,1,2,3,4,5,6]::smallint[]))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "default_days_of_week"
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "and",
          "terms": [
           {
            "op": "compare",
            "left": {
             "e": "call",
             "fn": "array_length",
             "args": [
              {
               "e": "col",
               "col": "default_days_of_week"
              },
              {
               "e": "lit",
               "value": 1
              }
             ]
            },
            "cmp": ">=",
            "right": {
             "e": "lit",
             "value": 1
            }
           },
           {
            "op": "compare",
            "left": {
             "e": "call",
             "fn": "array_length",
             "args": [
              {
               "e": "col",
               "col": "default_days_of_week"
              },
              {
               "e": "lit",
               "value": 1
              }
             ]
            },
            "cmp": "<=",
            "right": {
             "e": "lit",
             "value": 7
            }
           }
          ]
         },
         {
          "op": "contained_by",
          "col": "default_days_of_week",
          "values": [
           0,
           1,
           2,
           3,
           4,
           5,
           6
          ]
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "schedule_definitions_start_event_kind_check",
     "sql": "CHECK (start_event_kind IN ('template_sent','status_reached','manual'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "start_event_kind",
      "values": [
       "template_sent",
       "status_reached",
       "manual"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which workflow",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_template_id_fkey",
     "sql": "FOREIGN KEY (template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "The template that goes out on the schedule",
     "enforced": true,
     "columns": [
      "template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_start_template_id_fkey",
     "sql": "FOREIGN KEY (start_template_id) REFERENCES email_templates (id)  [derived from the column]",
     "note": "For template_sent",
     "enforced": true,
     "columns": [
      "start_template_id"
     ],
     "refTable": "email_templates",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_start_status_id_fkey",
     "sql": "FOREIGN KEY (start_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "For status_reached",
     "enforced": true,
     "columns": [
      "start_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_stop_status_id_fkey",
     "sql": "FOREIGN KEY (stop_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "For stop on status_reached",
     "enforced": true,
     "columns": [
      "stop_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "schedule_definitions_editable_by_role_id_fkey",
     "sql": "FOREIGN KEY (editable_by_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "Who may change it",
     "enforced": true,
     "columns": [
      "editable_by_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "needs_list_status · weekly_days {1,3,5} · 08:00 America/Los_Angeles · start_event_kind template_sent, start_template kickoff · stop_event_kind status_reached, stop_status Funded · suppress_when_empty true · per_loan_editable true, editable_by client_management.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "template_id",
    "start_template_id",
    "start_status_id",
    "stop_status_id",
    "editable_by_role_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "notification_rules",
   "area": "comms",
   "kind": "config",
   "relation": "table",
   "purpose": "In-app alerts for staff — a finding raised, a recipient that could not be resolved, a gate refusal — kept strictly apart from client email by the fact that this table cannot name an email template or an outside party at all.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which workflow"
    },
    {
     "name": "key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "finding_raised, unresolved_recipient, gate_refused, no_fly_match, assignment_changed, reply_recorded, document_rejected"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called in settings"
    },
    {
     "name": "event_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The platform event it watches, matched against the events table's action"
    },
    {
     "name": "condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Narrows it — only on loans in Internal Review, only for this capital source"
    },
    {
     "name": "audience_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "role | seat | actor | watchers — every value names staff. There is deliberately no party option and no template_id column"
    },
    {
     "name": "role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "For role"
    },
    {
     "name": "seat",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "For seat — loan_officer, client_manager, credit, closing"
    },
    {
     "name": "surface",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "inbox | badge | banner | digest"
    },
    {
     "name": "severity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "info | attention | blocking — blocking means the banner must be acknowledged, as the No Fly pop-up is"
    },
    {
     "name": "digest_schedule_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "schedule_definitions",
     "note": "For digest — and only ever an internal-audience schedule"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Retired without deleting"
    },
    {
     "name": "is_assumption",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True where nobody asked for the alert and we added it"
    },
    {
     "name": "source_note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where it came from"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "notification_rules_workflow_version_id_key_key",
     "sql": "UNIQUE (workflow_version_id, key)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id",
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "notification_rules_audience_kind_check",
     "sql": "CHECK (audience_kind IN ('role','seat','actor','watchers'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "audience_kind",
      "values": [
       "role",
       "seat",
       "actor",
       "watchers"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "notification_rules_check",
     "sql": "CHECK ((audience_kind = 'role') = (role_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "audience_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "role"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "role_id"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "notification_rules_check1",
     "sql": "CHECK ((audience_kind = 'seat') = (seat IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "compare",
       "left": {
        "e": "col",
        "col": "audience_kind"
       },
       "cmp": "=",
       "right": {
        "e": "lit",
        "value": "seat"
       }
      },
      "right": {
       "op": "is_not_null",
       "col": "seat"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "notification_rules_surface_check",
     "sql": "CHECK (surface IN ('inbox','badge','banner','digest'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "surface",
      "values": [
       "inbox",
       "badge",
       "banner",
       "digest"
      ],
      "negated": false
     }
    },
    {
     "kind": "foreign_key",
     "name": "notification_rules_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "Which workflow",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "notification_rules_condition_id_fkey",
     "sql": "FOREIGN KEY (condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Narrows it — only on loans in Internal Review, only for this capital source",
     "enforced": true,
     "columns": [
      "condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "notification_rules_role_id_fkey",
     "sql": "FOREIGN KEY (role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "For role",
     "enforced": true,
     "columns": [
      "role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "notification_rules_digest_schedule_definition_id_fkey",
     "sql": "FOREIGN KEY (digest_schedule_definition_id) REFERENCES schedule_definitions (id)  [derived from the column]",
     "note": "For digest — and only ever an internal-audience schedule",
     "enforced": true,
     "columns": [
      "digest_schedule_definition_id"
     ],
     "refTable": "schedule_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "unresolved_recipient · event_kind message.recipient_unresolved · audience_kind seat, seat client_manager · surface banner · severity attention — the client manager who opened the Title Kick-off before the title company was on the loan sees it in the app, and nobody outside Spreo hears about it.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "condition_id",
    "role_id",
    "digest_schedule_definition_id"
   ],
   "triggers": [
    "draft_only_write"
   ]
  },
  {
   "name": "template_validations",
   "area": "comms",
   "kind": "audit",
   "relation": "table",
   "purpose": "What the checker found when a template version was last examined — one row per problem — and the gate that stops a version going live while a blocking problem is open.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "run_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Groups every finding from one run"
    },
    {
     "name": "template_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "email_template_versions",
     "note": "The version examined"
    },
    {
     "name": "run_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the run happened"
    },
    {
     "name": "run_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who asked for it, or null for the automatic run on save"
    },
    {
     "name": "finding_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "unknown_merge_token, internal_token_on_client_template, guarantor_token_outside_party_block, unresolvable_selector, no_unconditional_sender, bcc_not_permitted, second_bcc_in_workflow…"
    },
    {
     "name": "severity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "error or warning"
    },
    {
     "name": "blocking",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "An error that refuses the publish"
    },
    {
     "name": "detail",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "In plain words, naming the thing — 'the token sponsor.fico does not exist'"
    },
    {
     "name": "token_text",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The token, where the finding is about one"
    },
    {
     "name": "selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "recipient_selectors",
     "note": "The selector, where the finding is about one"
    },
    {
     "name": "cleared_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "Set when a later run no longer reports it; rows are never deleted"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "template_validations_severity_check",
     "sql": "CHECK (severity IN ('error','warning'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "severity",
      "values": [
       "error",
       "warning"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "template_validations_check",
     "sql": "CHECK (blocking = false OR severity = 'error')",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "blocking"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "severity"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "error"
        }
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "template_validations_declared_trigger",
     "sql": "Trigger on email_template_versions: published_at may only be set when no row for the latest run_id on that version has blocking = true and cleared_at IS NULL",
     "note": "",
     "enforced": false,
     "trigger": "declared",
     "reason": "a cross-table trigger the design states in prose"
    },
    {
     "kind": "foreign_key",
     "name": "template_validations_template_version_id_fkey",
     "sql": "FOREIGN KEY (template_version_id) REFERENCES email_template_versions (id)  [derived from the column]",
     "note": "The version examined",
     "enforced": true,
     "columns": [
      "template_version_id"
     ],
     "refTable": "email_template_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_validations_run_by_fkey",
     "sql": "FOREIGN KEY (run_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who asked for it, or null for the automatic run on save",
     "enforced": true,
     "columns": [
      "run_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "template_validations_selector_id_fkey",
     "sql": "FOREIGN KEY (selector_id) REFERENCES recipient_selectors (id)  [derived from the column]",
     "note": "The selector, where the finding is about one",
     "enforced": true,
     "columns": [
      "selector_id"
     ],
     "refTable": "recipient_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Run against loi_issue v4 while it was being written: one blocking row, finding_kind unknown_merge_token, token_text 'sponsor.fico', detail 'No merge variable called sponsor.fico. Did you mean loan.minimum_fico?' Publishing was refused until it was fixed. A second, non-blocking warning on a different workflow: second_bcc_in_workflow — the record says there is only one bcc, and the checker can say when somebody has added a second, though it cannot forbid it.",
   "existing": "",
   "indexes": [
    "template_version_id",
    "run_by",
    "selector_id"
   ],
   "triggers": [
    "declared"
   ]
  },
  {
   "name": "version_validations",
   "area": "publish",
   "kind": "audit",
   "relation": "table",
   "purpose": "One row per time the platform checked a draft version for problems, with the verdict — because nothing is allowed to publish that has not passed.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version that was checked"
    },
    {
     "name": "content_hash",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The hash of the draft as it stood at the moment of the run. A pass only counts if the draft has not changed since — otherwise the studio makes you run it again."
    },
    {
     "name": "trigger",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "on_save · manual · pre_publish · scheduled. The studio validates continuously on save; publish runs it once more and will not take the older result."
    },
    {
     "name": "result",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "pass · pass_with_warnings · fail"
    },
    {
     "name": "error_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many blocking problems"
    },
    {
     "name": "warning_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many non-blocking ones"
    },
    {
     "name": "ruleset_version",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which validator ran — so a pass recorded a year ago is still explainable after the validator itself has been improved."
    },
    {
     "name": "duration_ms",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How long it took; the studio shows it because a validator that takes thirty seconds stops being run."
    },
    {
     "name": "run_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "run_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who asked for it — empty when the studio ran it automatically on save"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "version_validations_result_check",
     "sql": "CHECK (result IN ('pass','pass_with_warnings','fail'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "result",
      "values": [
       "pass",
       "pass_with_warnings",
       "fail"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_validations_trigger_check",
     "sql": "CHECK (trigger IN ('on_save','manual','pre_publish','scheduled'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "trigger",
      "values": [
       "on_save",
       "manual",
       "pre_publish",
       "scheduled"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_validations_check",
     "sql": "CHECK (result <> 'fail' OR error_count > 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "result"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "fail"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "error_count"
        },
        "cmp": ">",
        "right": {
         "e": "lit",
         "value": 0
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "version_validations_check1",
     "sql": "CHECK (result = 'fail' OR error_count = 0)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "result"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "fail"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "error_count"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": 0
        }
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "version_validations_append_only",
     "sql": "Insert-only: trigger refusing UPDATE and DELETE",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "foreign_key",
     "name": "version_validations_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version that was checked",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_validations_run_by_fkey",
     "sql": "FOREIGN KEY (run_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who asked for it — empty when the studio ran it automatically on save",
     "enforced": true,
     "columns": [
      "run_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Run 12 on draft version 3, trigger = pre_publish, result = fail, error_count = 2: 'Closed' was added as a status but nothing leads into it, and permission grant #118 names the role internal_pre_approval_reviewer, which this draft deleted. Run 13, forty minutes later, same draft with both fixed: pass_with_warnings, warning_count = 1 (the Workflow tab has no fields — waived, because it is a task list, not a form).",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "run_by"
   ],
   "triggers": [
    "append_only"
   ]
  },
  {
   "name": "version_validation_findings",
   "area": "publish",
   "kind": "audit",
   "relation": "table",
   "purpose": "One row per problem the validator found, written in a sentence an administrator can act on and pointing at the exact row that caused it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "validation_id",
     "type": "uuid",
     "key": "fk",
     "ref": "version_validations",
     "note": "The run that produced it"
    },
    {
     "name": "severity",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "error blocks the publish; warning does not"
    },
    {
     "name": "code",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The machine name of the check — unreachable_stage, unreachable_status, no_path_to_terminal, dangling_condition_ref, gate_references_missing_field, orphan_field, field_without_group…"
    },
    {
     "name": "entity_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which configuration table the problem is in"
    },
    {
     "name": "entity_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Which row — the studio deep-links straight to it"
    },
    {
     "name": "entity_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The human key, e.g. investor_review.items_requested, so the finding still reads after the row is gone"
    },
    {
     "name": "path",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Where in the shape, e.g. stages[4].statuses[2].transitions — for the builder's inline markers"
    },
    {
     "name": "message",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The plain sentence shown on screen"
    },
    {
     "name": "waived",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A warning an administrator has accepted"
    },
    {
     "name": "waived_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who accepted it"
    },
    {
     "name": "waived_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "waiver_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — mandatory, exactly like a gate override"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "version_validation_findings_severity_check",
     "sql": "CHECK (severity IN ('error','warning'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "severity",
      "values": [
       "error",
       "warning"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_validation_findings_check",
     "sql": "CHECK (NOT waived OR severity = 'warning') — an error can never be waived; that is the whole point of the pass",
     "note": "an error can never be waived; that is the whole point of the pass",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "waived",
         "negated": false
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "severity"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "warning"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "version_validation_findings_check1",
     "sql": "CHECK (NOT waived OR (waived_by IS NOT NULL AND waiver_reason IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "not",
        "term": {
         "op": "bool_col",
         "col": "waived",
         "negated": false
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "waived_by"
         },
         {
          "op": "is_not_null",
          "col": "waiver_reason"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "version_validation_findings_append_only_except",
     "sql": "Insert-only except for the waiver columns",
     "note": "",
     "enforced": true,
     "trigger": "append_only_except"
    },
    {
     "kind": "foreign_key",
     "name": "version_validation_findings_validation_id_fkey",
     "sql": "FOREIGN KEY (validation_id) REFERENCES version_validations (id)  [derived from the column]",
     "note": "The run that produced it",
     "enforced": true,
     "columns": [
      "validation_id"
     ],
     "refTable": "version_validations",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_validation_findings_waived_by_fkey",
     "sql": "FOREIGN KEY (waived_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who accepted it",
     "enforced": true,
     "columns": [
      "waived_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "validation_id = run 12, severity = error, code = status_without_outbound_transition, entity_key = 'approved_closing.closed', message = 'Closed can be entered but never left, and it is not marked terminal. A loan that reaches it would be stuck.' Second row: severity = error, code = grant_names_missing_role, entity_key = 'grant#118 → internal_pre_approval_reviewer', message = 'This permission grant names a role this version does not contain. Restore the…",
   "existing": "",
   "indexes": [
    "validation_id",
    "waived_by"
   ],
   "triggers": [
    "append_only_except"
   ]
  },
  {
   "name": "version_migrations",
   "area": "publish",
   "kind": "config",
   "relation": "table",
   "purpose": "A plan to move loans that are already in flight from one version of the process to another — drafted, dry-run, reported on, and only then applied, one loan at a time and only to loans someone opted in.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "from_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version loans are on now"
    },
    {
     "name": "to_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version they would move to. Must be published."
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called in the studio — 'RTL v2 → v3'"
    },
    {
     "name": "reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why anyone would move a live loan at all"
    },
    {
     "name": "status",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "draft · dry_run · ready · applying · applied · abandoned"
    },
    {
     "name": "scope_condition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "conditions",
     "note": "Which loans are candidates at all — e.g. 'stage is Pre-Processing or Processing'. Empty means every loan on from_version."
    },
    {
     "name": "opt_in",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Always true. Present as a column so the value is visible rather than assumed: no loan moves version because someone published something."
    },
    {
     "name": "candidate_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Loans in scope at the last dry run"
    },
    {
     "name": "mappable_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many could move"
    },
    {
     "name": "blocked_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many could not — this is the number an administrator actually reads"
    },
    {
     "name": "migrated_count",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "How many actually moved"
    },
    {
     "name": "dry_run_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the report was last produced"
    },
    {
     "name": "applied_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the first loan actually moved"
    },
    {
     "name": "applied_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who applied it"
    },
    {
     "name": "abandoned_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was given up on; the report stays"
    },
    {
     "name": "created_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who drafted it"
    },
    {
     "name": "created_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this row was created"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "version_migrations_check",
     "sql": "CHECK (from_version_id <> to_version_id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "compare",
      "left": {
       "e": "col",
       "col": "from_version_id"
      },
      "cmp": "<>",
      "right": {
       "e": "col",
       "col": "to_version_id"
      }
     }
    },
    {
     "kind": "check",
     "name": "version_migrations_status_check",
     "sql": "CHECK (status IN ('draft','dry_run','ready','applying','applied','abandoned'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "status",
      "values": [
       "draft",
       "dry_run",
       "ready",
       "applying",
       "applied",
       "abandoned"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_migrations_opt_in_check",
     "sql": "CHECK (opt_in) — a hard true; the column documents a decision rather than offering a choice",
     "note": "a hard true; the column documents a decision rather than offering a choice",
     "enforced": true,
     "predicate": {
      "op": "bool_col",
      "col": "opt_in",
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_migrations_check1",
     "sql": "CHECK (status <> 'ready' OR dry_run_at IS NOT NULL) — nothing becomes applicable without a dry run",
     "note": "nothing becomes applicable without a dry run",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "status"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "ready"
        }
       },
       {
        "op": "is_not_null",
        "col": "dry_run_at"
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "version_migrations_migration_target_published",
     "sql": "A trigger refuses a to_version_id whose status is not 'published'",
     "note": "",
     "enforced": true,
     "trigger": "migration_target_published"
    },
    {
     "kind": "foreign_key",
     "name": "version_migrations_from_version_id_fkey",
     "sql": "FOREIGN KEY (from_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version loans are on now",
     "enforced": true,
     "columns": [
      "from_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migrations_to_version_id_fkey",
     "sql": "FOREIGN KEY (to_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version they would move to. Must be published.",
     "enforced": true,
     "columns": [
      "to_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migrations_scope_condition_id_fkey",
     "sql": "FOREIGN KEY (scope_condition_id) REFERENCES conditions (id)  [derived from the column]",
     "note": "Which loans are candidates at all — e.g. 'stage is Pre-Processing or Processing'. Empty means every loan on from_version.",
     "enforced": true,
     "columns": [
      "scope_condition_id"
     ],
     "refTable": "conditions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migrations_applied_by_fkey",
     "sql": "FOREIGN KEY (applied_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who applied it",
     "enforced": true,
     "columns": [
      "applied_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migrations_created_by_fkey",
     "sql": "FOREIGN KEY (created_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who drafted it",
     "enforced": true,
     "columns": [
      "created_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "'RTL v2 → v3', reason = 'Post Funding and Closed exist now; loans heading for Funded should be able to reach them', scope = every loan on v2, dry run 2026-09-19: candidate_count 41, mappable_count 38, blocked_count 3. Applied the same afternoon to 34 loans whose client managers opted in; the remaining 4 mappable loans and the 3 blocked ones stayed on v2 and will run out their lives on it.",
   "existing": "",
   "indexes": [
    "from_version_id",
    "to_version_id",
    "scope_condition_id",
    "applied_by",
    "created_by"
   ],
   "triggers": [
    "migration_target_published"
   ]
  },
  {
   "name": "version_migration_map",
   "area": "publish",
   "kind": "config",
   "relation": "table",
   "purpose": "The dictionary for one migration: this old status becomes that new one, this field's values carry across unchanged, and this one has no equivalent at all — which is what stops a loan sitting on it from moving.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "migration_id",
     "type": "uuid",
     "key": "fk",
     "ref": "version_migrations",
     "note": "The migration this belongs to"
    },
    {
     "name": "object_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "stage · status · tab · field_group · field · requirement_type · role · email_template · review_layer · permutation_value"
    },
    {
     "name": "from_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The key in the old version, e.g. 'approved_closing.docs_sent'"
    },
    {
     "name": "from_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The old row, when it still exists"
    },
    {
     "name": "to_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The key in the new version, e.g. 'approved_closing.docs_out'. Empty means there is no equivalent."
    },
    {
     "name": "to_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The new row"
    },
    {
     "name": "disposition",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "map (rewrite the pointer) · keep_value (the value survives even though the definition moved) · drop (stop carrying it, and say so in the report) · block (a loan standing on this object cannot migrate…"
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why — shown in the report beside every blocked loan"
    },
    {
     "name": "auto_generated",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "True when the studio matched the two by key without being told; false when an administrator drew the line by hand"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "version_migration_map_migration_id_object_kind_from_key_key",
     "sql": "UNIQUE (migration_id, object_kind, from_key)",
     "note": "",
     "enforced": true,
     "columns": [
      "migration_id",
      "object_kind",
      "from_key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "version_migration_map_disposition_check",
     "sql": "CHECK (disposition IN ('map','keep_value','drop','block'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "disposition",
      "values": [
       "map",
       "keep_value",
       "drop",
       "block"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_migration_map_check",
     "sql": "CHECK (disposition <> 'map' OR to_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "disposition"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "map"
        }
       },
       {
        "op": "is_not_null",
        "col": "to_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "version_migration_map_check1",
     "sql": "CHECK (disposition <> 'block' OR note IS NOT NULL) — a block without a stated reason is a report nobody can act on",
     "note": "a block without a stated reason is a report nobody can act on",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "disposition"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "block"
        }
       },
       {
        "op": "is_not_null",
        "col": "note"
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "version_migration_map_note",
     "sql": "A validation check (code = migration_map_incomplete) refuses to mark the migration 'ready' while any object present in from_version is absent from this table",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_map_migration_id_fkey",
     "sql": "FOREIGN KEY (migration_id) REFERENCES version_migrations (id)  [derived from the column]",
     "note": "The migration this belongs to",
     "enforced": true,
     "columns": [
      "migration_id"
     ],
     "refTable": "version_migrations",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Three rows from the RTL v2→v3 map. object_kind = status, from_key = 'approved_closing.docs_sent', to_key = 'approved_closing.docs_out', disposition = 'map', auto_generated = false (the keys differ, so an administrator drew it). object_kind = status, from_key = 'pre_approval.investor_approval_requested', to_key = null, disposition = 'block', note = 'v3 folds this into Investor Review · In Review. A loan actually sitting here needs someone to decide which…",
   "existing": "",
   "indexes": [
    "migration_id"
   ],
   "triggers": []
  },
  {
   "name": "version_migration_loans",
   "area": "publish",
   "kind": "audit",
   "relation": "table",
   "purpose": "One row per loan a migration touches or refuses to touch, with the reason — this table is the report an administrator reads before anything moves, and the record of what happened afterwards.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "migration_id",
     "type": "uuid",
     "key": "fk",
     "ref": "version_migrations",
     "note": "The migration"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "eligibility",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "mappable · blocked · pinned · out_of_scope"
    },
    {
     "name": "blocked_by",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The map rows that blocked it, each with its object_kind, from_key and note — so the report reads 'blocked: sits at Investor Approval Requested, which v3 removed' rather than 'blocked'"
    },
    {
     "name": "from_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "Where it stands now"
    },
    {
     "name": "to_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "Where it would stand after"
    },
    {
     "name": "from_stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Stage before"
    },
    {
     "name": "to_stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Stage after"
    },
    {
     "name": "dry_run_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this loan was last evaluated"
    },
    {
     "name": "dry_run_result",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Everything that would change: fields that lose their home, needs-list items a new rule would add or retire, gates that would newly fail, permission effects that change for the assigned client manager"
    },
    {
     "name": "opted_in_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who agreed to move this specific loan — normally its client manager, not the administrator"
    },
    {
     "name": "opted_in_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "applied_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it actually moved"
    },
    {
     "name": "applied_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who ran it"
    },
    {
     "name": "rolled_back_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was put back on the old version"
    },
    {
     "name": "rollback_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "version_migration_loans_migration_id_loan_id_key",
     "sql": "UNIQUE (migration_id, loan_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "migration_id",
      "loan_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "version_migration_loans_eligibility_check",
     "sql": "CHECK (eligibility IN ('mappable','blocked','pinned','out_of_scope'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "eligibility",
      "values": [
       "mappable",
       "blocked",
       "pinned",
       "out_of_scope"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_migration_loans_check",
     "sql": "CHECK (eligibility <> 'blocked' OR blocked_by IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "eligibility"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "blocked"
        }
       },
       {
        "op": "is_not_null",
        "col": "blocked_by"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "version_migration_loans_check1",
     "sql": "CHECK (applied_at IS NULL OR (eligibility = 'mappable' AND opted_in_at IS NOT NULL)) — nothing moves that was not both mappable and opted in",
     "note": "nothing moves that was not both mappable and opted in",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "applied_at"
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "compare",
          "left": {
           "e": "col",
           "col": "eligibility"
          },
          "cmp": "=",
          "right": {
           "e": "lit",
           "value": "mappable"
          }
         },
         {
          "op": "is_not_null",
          "col": "opted_in_at"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "version_migration_loans_check2",
     "sql": "CHECK (rolled_back_at IS NULL OR applied_at IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "rolled_back_at"
       },
       {
        "op": "is_not_null",
        "col": "applied_at"
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_migration_id_fkey",
     "sql": "FOREIGN KEY (migration_id) REFERENCES version_migrations (id)  [derived from the column]",
     "note": "The migration",
     "enforced": true,
     "columns": [
      "migration_id"
     ],
     "refTable": "version_migrations",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_from_status_id_fkey",
     "sql": "FOREIGN KEY (from_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "Where it stands now",
     "enforced": true,
     "columns": [
      "from_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_to_status_id_fkey",
     "sql": "FOREIGN KEY (to_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "Where it would stand after",
     "enforced": true,
     "columns": [
      "to_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_from_stage_id_fkey",
     "sql": "FOREIGN KEY (from_stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Stage before",
     "enforced": true,
     "columns": [
      "from_stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_to_stage_id_fkey",
     "sql": "FOREIGN KEY (to_stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Stage after",
     "enforced": true,
     "columns": [
      "to_stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_opted_in_by_fkey",
     "sql": "FOREIGN KEY (opted_in_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who agreed to move this specific loan — normally its client manager, not the administrator",
     "enforced": true,
     "columns": [
      "opted_in_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_migration_loans_applied_by_fkey",
     "sql": "FOREIGN KEY (applied_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who ran it",
     "enforced": true,
     "columns": [
      "applied_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "migration = RTL v2→v3, loan 2026-0388, eligibility = 'blocked', blocked_by = [ { object_kind: 'status', from_key: 'pre_approval.investor_approval_requested', note: 'v3 folds this into Investor Review · In Review…' } ]. And loan 2026-0412, eligibility = 'mappable', from_status = Internal Review · In Review, to_status = the identical status in v3, dry_run_result = { fields_losing_home: [], needs_items_added: ['Plans — v3 attaches Plans to Heavy Reno as well…",
   "existing": "",
   "indexes": [
    "migration_id",
    "loan_id",
    "from_status_id",
    "to_status_id",
    "from_stage_id",
    "to_stage_id",
    "opted_in_by",
    "applied_by"
   ],
   "triggers": []
  },
  {
   "name": "config_snapshots",
   "area": "publish",
   "kind": "config",
   "relation": "table",
   "purpose": "The whole of a published version — every stage, status, transition, gate, tab, field, rule and template — frozen as one JSON document, so a screen can be built from a single read and a loan from two years ago still renders exactly as it did.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "unique",
     "ref": "workflow_versions",
     "note": "The version this is a snapshot of — one snapshot per published version, built inside the publish transaction"
    },
    {
     "name": "content",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The resolved configuration: stages and their owning roles, statuses with their terminal flags, transitions with their gates and effects, the eleven tabs in order, field groups with their render…"
    },
    {
     "name": "content_hash",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "SHA-256 of content — the cache key every process holds"
    },
    {
     "name": "row_counts",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "How many of each kind, for the studio's \"what changed\" summary between two versions"
    },
    {
     "name": "byte_size",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Size on disk; a snapshot that starts growing past a megabyte is a signal the configuration is carrying something it should not"
    },
    {
     "name": "built_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it was built"
    },
    {
     "name": "built_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The publisher"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "config_snapshots_workflow_version_id_key",
     "sql": "UNIQUE (workflow_version_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "trigger",
     "name": "config_snapshots_append_only",
     "sql": "Trigger refusing UPDATE and DELETE — immutable once written, because loans point at it",
     "note": "immutable once written, because loans point at it",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "note",
     "name": "config_snapshots_note",
     "sql": "The snapshot is built inside the publish transaction from the rows, never lazily afterwards; a snapshot that can be rebuilt on demand is a snapshot that can drift from the rows it claims to…",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "config_snapshots_built_by_fkey",
     "sql": "FOREIGN KEY (built_by) REFERENCES users (id)  [derived from the column]",
     "note": "The publisher",
     "enforced": true,
     "columns": [
      "built_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Snapshot of Spreo RTL version 3: 812 KB, hash 9f3c…, row_counts = { stages: 6, statuses: 23, transitions: 41, gates: 5, tabs: 11, field_groups: 34, fields: 190, permutation_dimensions: 7, requirement_types: 30, needs_rules: 11, review_layers: 4, email_templates: 31, triggers: 6 }.",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "built_by"
   ],
   "triggers": [
    "draft_only_write",
    "append_only"
   ]
  },
  {
   "name": "admin_surfaces",
   "area": "publish",
   "kind": "config",
   "relation": "table",
   "purpose": "The list of screens in the admin studio, held as rows so that access to each one is an ordinary permission grant rather than a hard-coded check on the Admin role.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "key",
     "type": "text",
     "key": "unique",
     "ref": "",
     "note": "workflow_builder · stage_editor · field_catalogue · permission_matrix · rule_builder · template_editor · permutation_editor · requirement_catalogue · label_vocabulary · simulator · publish_console ·…"
    },
    {
     "name": "name",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "What it is called on screen"
    },
    {
     "name": "description",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "One sentence, shown in the studio's own navigation"
    },
    {
     "name": "capability",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The strongest thing this screen can do: read · edit · publish · migrate. The three that are not 'read' or 'edit' are the ones that should be granted to one or two people, not to a role called Admin."
    },
    {
     "name": "requires_version_status",
     "type": "text[]",
     "key": "",
     "ref": "",
     "note": "Which version states the screen operates on — the editors are {draft}, the simulator is {draft,published}, the audit viewer is unrestricted"
    },
    {
     "name": "ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "Order in the studio navigation"
    },
    {
     "name": "active",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "A surface that is built but switched off"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "admin_surfaces_key_key",
     "sql": "UNIQUE (key)",
     "note": "",
     "enforced": true,
     "columns": [
      "key"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "admin_surfaces_capability_check",
     "sql": "CHECK (capability IN ('read','edit','publish','migrate'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "capability",
      "values": [
       "read",
       "edit",
       "publish",
       "migrate"
      ],
      "negated": false
     }
    },
    {
     "kind": "note",
     "name": "admin_surfaces_note",
     "sql": "Honest scope: the screens themselves are code. These rows exist for exactly one reason — so that permission_grants can name them, and 'who may publish a workflow version' can be answered by…",
     "note": "so that permission_grants can name them, and 'who may publish a workflow version' can be answered by…",
     "enforced": false,
     "reason": "a design note, not a constraint"
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "key = 'permission_matrix', name = 'Permission matrix', capability = 'edit', requires_version_status = {draft}, description = 'The role × field grid — the screen that finally answers the view-access and update-access columns that are empty against all 139 confirmed fields in Jon''s register.' And key = 'publish_console', capability = 'publish', description = 'Validate, compare with the live version, and publish. Refuses while any error stands.' — granted…",
   "existing": "",
   "indexes": [],
   "triggers": []
  },
  {
   "name": "version_simulations",
   "area": "publish",
   "kind": "audit",
   "relation": "table",
   "purpose": "A dry run of a draft version against a made-up loan or a real one, kept as a row so two administrators can argue about the same result rather than about their memories of it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version being simulated — usually a draft"
    },
    {
     "name": "compared_to_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "What it was compared against — usually the currently published version"
    },
    {
     "name": "kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "synthetic (invented permutations) · replay_loan (a real loan's own values, read-only) · role_view (one role's screen at one stage)"
    },
    {
     "name": "source_loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan replayed, when there is one. The simulation never writes to it."
    },
    {
     "name": "inputs",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The permutations, the guarantor count, the property state, the stage, the role being simulated"
    },
    {
     "name": "output",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What the draft produced: the Needs List it generated, the tabs and fields with their effects, which gates would pass, which templates would fire and to whom"
    },
    {
     "name": "diff",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "What differs from compared_to_version — the only part anyone actually reads"
    },
    {
     "name": "run_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "run_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who"
    },
    {
     "name": "pinned",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "Kept as evidence attached to the publish; unpinned runs are pruned after thirty days"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "version_simulations_kind_check",
     "sql": "CHECK (kind IN ('synthetic','replay_loan','role_view'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "kind",
      "values": [
       "synthetic",
       "replay_loan",
       "role_view"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "version_simulations_check",
     "sql": "CHECK (kind <> 'replay_loan' OR source_loan_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "kind"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "replay_loan"
        }
       },
       {
        "op": "is_not_null",
        "col": "source_loan_id"
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "version_simulations_note",
     "sql": "The simulator resolves a draft the slow way — walking grants and conditions rather than reading effective_permissions — because a draft has no materialised rows. That is deliberate: the…",
     "note": "walking grants and conditions rather than reading effective_permissions — because a draft has no materialised rows. That is deliberate: the…",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "version_simulations_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version being simulated — usually a draft",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_simulations_compared_to_version_id_fkey",
     "sql": "FOREIGN KEY (compared_to_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "What it was compared against — usually the currently published version",
     "enforced": true,
     "columns": [
      "compared_to_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_simulations_source_loan_id_fkey",
     "sql": "FOREIGN KEY (source_loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan replayed, when there is one. The simulation never writes to it.",
     "enforced": true,
     "columns": [
      "source_loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "version_simulations_run_by_fkey",
     "sql": "FOREIGN KEY (run_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who",
     "enforced": true,
     "columns": [
      "run_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "Draft RTL v4 replayed against loan 2026-0412, compared with published v3. diff = { needs_list_added: ['Plans — the draft attaches Plans to Heavy Reno and GUC as well as Adding SF, which answers open question 9'], needs_list_removed: [], permission_changes: [ { role: 'client_management', field: 'loans.buy_rate', from: 'read', to: 'hidden' } ], gates_now_failing: [], templates_newly_firing: ['Construction Order — because the draft widened its condition'] }…",
   "existing": "",
   "indexes": [
    "workflow_version_id",
    "compared_to_version_id",
    "source_loan_id",
    "run_by"
   ],
   "triggers": []
  },
  {
   "name": "loan_workflow_bindings",
   "area": "instance",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Which workflow version a loan is running, which selector chose it, and what its Permutations looked like at the moment it was chosen — so a version published this morning cannot change a loan that started last week.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan this belongs to"
    },
    {
     "name": "workflow_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_definitions",
     "note": "Which workflow it runs"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "Which exact version — every read of the process for this loan goes through here"
    },
    {
     "name": "workflow_selector_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_selectors",
     "note": "The rule that chose it. Empty means nothing matched and the default was used"
    },
    {
     "name": "match_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Plain English for the audit — 'Churchill portfolio refinance, specificity 3, beat Any refinance'"
    },
    {
     "name": "permutation_snapshot",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "Every Permutation value at the moment of binding, so a past decision can always be explained"
    },
    {
     "name": "is_current",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "The binding in force. Old bindings are kept, never overwritten"
    },
    {
     "name": "bound_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "bound_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who — empty when the system bound it"
    },
    {
     "name": "superseded_by_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_workflow_bindings",
     "note": "The binding that replaced this one"
    },
    {
     "name": "rebind_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why the loan was moved to a different workflow — required once the loan has left its first stage"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties this to the request that caused it"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_workflow_bindings_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "loan_workflow_bindings_check",
     "sql": "CHECK (is_current OR superseded_by_id IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "bool_col",
        "col": "is_current",
        "negated": false
       },
       {
        "op": "is_not_null",
        "col": "superseded_by_id"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_workflow_bindings_check1",
     "sql": "CHECK (superseded_by_id IS NULL OR superseded_by_id <> id)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "superseded_by_id"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "superseded_by_id"
        },
        "cmp": "<>",
        "right": {
         "e": "col",
         "col": "id"
        }
       }
      ]
     }
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id) — and a trigger asserting the version belongs to the definition",
     "note": "and a trigger asserting the version belongs to the definition",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan this belongs to",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_workflow_definition_id_fkey",
     "sql": "FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions (id)  [derived from the column]",
     "note": "Which workflow it runs",
     "enforced": true,
     "columns": [
      "workflow_definition_id"
     ],
     "refTable": "workflow_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_workflow_selector_id_fkey",
     "sql": "FOREIGN KEY (workflow_selector_id) REFERENCES workflow_selectors (id)  [derived from the column]",
     "note": "The rule that chose it. Empty means nothing matched and the default was used",
     "enforced": true,
     "columns": [
      "workflow_selector_id"
     ],
     "refTable": "workflow_selectors",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_bound_by_fkey",
     "sql": "FOREIGN KEY (bound_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who — empty when the system bound it",
     "enforced": true,
     "columns": [
      "bound_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_workflow_bindings_superseded_by_id_fkey",
     "sql": "FOREIGN KEY (superseded_by_id) REFERENCES loan_workflow_bindings (id)  [derived from the column]",
     "note": "The binding that replaced this one",
     "enforced": true,
     "columns": [
      "superseded_by_id"
     ],
     "refTable": "loan_workflow_bindings",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Loan 2026-0412 (42 Peach Street) bound at LOI issue to spreo_standard v2 by the selector 'Direct purchase, RTL', with a snapshot of Channel=Direct, Transaction=Purchase, Property=2-4 Unit, Loan Type=Heavy Reno, Capital Source=Fortress, Guarantors=2, Repeat Borrower=Y, Adding SF=Y. When v3 is published two weeks later this loan keeps running v2 all the way to Funded. loans also gains a denormalised workflow_version_id, written in the same transaction, so…",
   "existing": "",
   "indexes": [
    "loan_id",
    "workflow_definition_id",
    "workflow_version_id",
    "workflow_selector_id",
    "bound_by",
    "superseded_by_id"
   ],
   "triggers": []
  },
  {
   "name": "loan_stage_instances",
   "area": "instance",
   "kind": "runtime",
   "relation": "table",
   "purpose": "One row per visit to a stage, so a loan that goes into Internal Review, out to Items Requested and back in has three rows rather than one, each timed on its own.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version in force for this leg — carried here as well as on the binding, because a migrated loan has legs under two versions and a report has to be able to tell them apart"
    },
    {
     "name": "stage_id",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "Which stage"
    },
    {
     "name": "leg_ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "1 the first time the loan is in this stage, 2 the second — Dan's 'time date in, time date out, time date back in'"
    },
    {
     "name": "entered_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When this leg started"
    },
    {
     "name": "entered_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who moved it in — empty when the system did"
    },
    {
     "name": "entered_via_transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The configured transition that authorised the entry"
    },
    {
     "name": "exited_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it left. Empty means the loan is here now."
    },
    {
     "name": "exited_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who moved it out"
    },
    {
     "name": "exited_via_transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The transition that took it out"
    },
    {
     "name": "exit_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "advanced · sent_back · abandoned · migrated. 'migrated' exists so a version change does not look like process movement in the cycle-time report."
    },
    {
     "name": "owner_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "The stage's owning role at the moment of entry, snapshotted — a later version can hand the stage to a different role without falsifying history"
    },
    {
     "name": "owner_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The person who actually held it — the client manager assigned at the time"
    }
   ],
   "constraints": [
    {
     "kind": "unique",
     "name": "loan_stage_instances_loan_id_stage_id_leg_ordinal_key",
     "sql": "UNIQUE (loan_id, stage_id, leg_ordinal)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id",
      "stage_id",
      "leg_ordinal"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "check",
     "name": "loan_stage_instances_check",
     "sql": "CHECK (exited_at IS NULL OR exited_at >= entered_at)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "exited_at"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "exited_at"
        },
        "cmp": ">=",
        "right": {
         "e": "col",
         "col": "entered_at"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_stage_instances_check1",
     "sql": "CHECK (exit_reason IS NULL) = (exited_at IS NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "iff",
      "left": {
       "op": "is_null",
       "col": "exit_reason"
      },
      "right": {
       "op": "is_null",
       "col": "exited_at"
      },
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_stage_instances_exit_reason_check",
     "sql": "CHECK (exit_reason IN ('advanced','sent_back','abandoned','migrated'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "exit_reason",
      "values": [
       "advanced",
       "sent_back",
       "abandoned",
       "migrated"
      ],
      "negated": false
     }
    },
    {
     "kind": "trigger",
     "name": "loan_stage_instances_append_only_except",
     "sql": "Insert-only apart from the four exit columns, which are written once",
     "note": "",
     "enforced": true,
     "trigger": "append_only_except"
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version in force for this leg — carried here as well as on the binding, because a migrated loan has legs under two versions and a report has to be able to tell them apart",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_stage_id_fkey",
     "sql": "FOREIGN KEY (stage_id) REFERENCES stages (id)  [derived from the column]",
     "note": "Which stage",
     "enforced": true,
     "columns": [
      "stage_id"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_entered_by_fkey",
     "sql": "FOREIGN KEY (entered_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who moved it in — empty when the system did",
     "enforced": true,
     "columns": [
      "entered_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_entered_via_transition_id_fkey",
     "sql": "FOREIGN KEY (entered_via_transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The configured transition that authorised the entry",
     "enforced": true,
     "columns": [
      "entered_via_transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_exited_by_fkey",
     "sql": "FOREIGN KEY (exited_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who moved it out",
     "enforced": true,
     "columns": [
      "exited_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_exited_via_transition_id_fkey",
     "sql": "FOREIGN KEY (exited_via_transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The transition that took it out",
     "enforced": true,
     "columns": [
      "exited_via_transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_owner_role_id_fkey",
     "sql": "FOREIGN KEY (owner_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "The stage's owning role at the moment of entry, snapshotted — a later version can hand the stage to a different role without falsifying history",
     "enforced": true,
     "columns": [
      "owner_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_stage_instances_owner_user_id_fkey",
     "sql": "FOREIGN KEY (owner_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "The person who actually held it — the client manager assigned at the time",
     "enforced": true,
     "columns": [
      "owner_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loan 2026-0412, stage Internal Review, leg_ordinal 1, entered 2026-09-10 14:02 via submit_to_internal_review, owner_role = Internal Underwrite, owner_user = Marcus; exited 2026-09-11 09:40 via send_back, exit_reason = 'sent_back'. Leg 2 entered 2026-09-14 11:15 and is still open. Days in status reads the open leg; the cycle-time report reads both.",
   "existing": "",
   "indexes": [
    "loan_id",
    "workflow_version_id",
    "stage_id",
    "entered_by",
    "entered_via_transition_id",
    "exited_by",
    "exited_via_transition_id",
    "owner_role_id",
    "owner_user_id"
   ],
   "triggers": [
    "append_only_except"
   ]
  },
  {
   "name": "loan_status_history",
   "area": "instance",
   "kind": "runtime",
   "relation": "table",
   "purpose": "Every status change on a loan, one row each, with what it was, when, who did it and what caused it — the existing Phase-1 table, extended so that each row also names the version it was legal under and the configured transition that authorised it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier — existing"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan — existing"
    },
    {
     "name": "from_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "Status before — existing"
    },
    {
     "name": "to_status_id",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "Status after — existing"
    },
    {
     "name": "changed_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When — existing"
    },
    {
     "name": "changed_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who; empty when the system did it — existing"
    },
    {
     "name": "cause",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing, and now constrained to the configured trigger kinds plus two new ones: manual · email_sent · reply_recorded · system · gate_override · migrated"
    },
    {
     "name": "message_id",
     "type": "uuid",
     "key": "fk",
     "ref": "messages",
     "note": "The email that caused it, if one did — existing"
    },
    {
     "name": "override_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Filled only when a gate was overridden — existing"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties this to the request that caused it — existing"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW — the version under which this move was a legal one. Without it, a status id on a migrated loan is ambiguous."
    },
    {
     "name": "status_transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "NEW — which configured transition row authorised the move. Empty for a migration or a system correction, which is how those are told apart from process movement."
    },
    {
     "name": "stage_instance_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_stage_instances",
     "note": "NEW — the stage leg this move opened or closed"
    },
    {
     "name": "leg_ordinal",
     "type": "integer",
     "key": "",
     "ref": "",
     "note": "NEW — how many times this exact from→to pair has fired on this loan. The third round trip through Items Requested is leg 3, and the report can say so."
    },
    {
     "name": "gate_evaluation_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loan_gate_evaluations",
     "note": "NEW — the gate test that let this move through, or the override that forced it"
    },
    {
     "name": "override_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "NEW — who overrode. The existing table recorded the reason but not the person."
    },
    {
     "name": "override_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "NEW — the role they were acting in, because a person can hold more than one and only some of them may override"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "loan_status_history_check",
     "sql": "CHECK (override_reason IS NULL OR (override_by IS NOT NULL AND override_role_id IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "override_reason"
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "override_by"
         },
         {
          "op": "is_not_null",
          "col": "override_role_id"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_status_history_cause_check",
     "sql": "CHECK (cause IN ('manual','email_sent','reply_recorded','system','gate_override','migrated'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "cause",
      "values": [
       "manual",
       "email_sent",
       "reply_recorded",
       "system",
       "gate_override",
       "migrated"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_status_history_check1",
     "sql": "CHECK (cause <> 'migrated' OR status_transition_id IS NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "cause"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "migrated"
        }
       },
       {
        "op": "is_null",
        "col": "status_transition_id"
       }
      ]
     }
    },
    {
     "kind": "trigger",
     "name": "loan_status_history_append_only",
     "sql": "Insert-only: a trigger refuses UPDATE and DELETE. Each leg of a back-and-forth is its own row and nothing is ever collapsed.",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "trigger",
     "name": "loan_status_history_transition_must_exist",
     "sql": "The existing database trigger that refuses a (from, to) pair absent from status_transitions is kept, and now scopes its lookup by workflow_version_id",
     "note": "",
     "enforced": true,
     "trigger": "transition_must_exist"
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan — existing",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_from_status_id_fkey",
     "sql": "FOREIGN KEY (from_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "Status before — existing",
     "enforced": true,
     "columns": [
      "from_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_to_status_id_fkey",
     "sql": "FOREIGN KEY (to_status_id) REFERENCES statuses (id)  [derived from the column]",
     "note": "Status after — existing",
     "enforced": true,
     "columns": [
      "to_status_id"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_changed_by_fkey",
     "sql": "FOREIGN KEY (changed_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who; empty when the system did it — existing",
     "enforced": true,
     "columns": [
      "changed_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_message_id_fkey",
     "sql": "FOREIGN KEY (message_id) REFERENCES messages (id)  [derived from the column]",
     "note": "The email that caused it, if one did — existing",
     "enforced": true,
     "columns": [
      "message_id"
     ],
     "refTable": "messages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW — the version under which this move was a legal one. Without it, a status id on a migrated loan is ambiguous.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_status_transition_id_fkey",
     "sql": "FOREIGN KEY (status_transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "NEW — which configured transition row authorised the move. Empty for a migration or a system correction, which is how those are told apart from process movement.",
     "enforced": true,
     "columns": [
      "status_transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_stage_instance_id_fkey",
     "sql": "FOREIGN KEY (stage_instance_id) REFERENCES loan_stage_instances (id)  [derived from the column]",
     "note": "NEW — the stage leg this move opened or closed",
     "enforced": true,
     "columns": [
      "stage_instance_id"
     ],
     "refTable": "loan_stage_instances",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_gate_evaluation_id_fkey",
     "sql": "FOREIGN KEY (gate_evaluation_id) REFERENCES loan_gate_evaluations (id)  [derived from the column]",
     "note": "NEW — the gate test that let this move through, or the override that forced it",
     "enforced": true,
     "columns": [
      "gate_evaluation_id"
     ],
     "refTable": "loan_gate_evaluations",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_override_by_fkey",
     "sql": "FOREIGN KEY (override_by) REFERENCES users (id)  [derived from the column]",
     "note": "NEW — who overrode. The existing table recorded the reason but not the person.",
     "enforced": true,
     "columns": [
      "override_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_status_history_override_role_id_fkey",
     "sql": "FOREIGN KEY (override_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "NEW — the role they were acting in, because a person can hold more than one and only some of them may override",
     "enforced": true,
     "columns": [
      "override_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "2026-09-11 09:40 · In Review → Items Requested · changed_by Marcus · cause 'manual' · status_transition_id = internal_review.send_back · workflow_version_id = RTL v2 · stage_instance_id = the Internal Review leg 1 row · leg_ordinal = 1. Three days later the mirror row goes back the other way as leg 2, and the loan has four timestamps where a status column would have had one.",
   "existing": "loan_status_history",
   "indexes": [
    "loan_id",
    "from_status_id",
    "to_status_id",
    "changed_by",
    "message_id",
    "workflow_version_id",
    "status_transition_id",
    "stage_instance_id",
    "gate_evaluation_id",
    "override_by",
    "override_role_id"
   ],
   "triggers": [
    "append_only",
    "transition_must_exist"
   ]
  },
  {
   "name": "loan_gate_evaluations",
   "area": "instance",
   "kind": "audit",
   "relation": "table",
   "purpose": "Every time a gate was tested — which action was attempted, exactly what was unmet in the words the client will read, and who overrode it.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "The version whose gate definition was evaluated"
    },
    {
     "name": "subject_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "transition · action · generation — a status move, a toolbar action such as removing a Needs List item, or a document generation such as the LOI"
    },
    {
     "name": "subject_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The transition, action or document template that was gated"
    },
    {
     "name": "gate_definition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "gate_definitions",
     "note": "The gate that ran"
    },
    {
     "name": "attempted_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When"
    },
    {
     "name": "attempted_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who tried"
    },
    {
     "name": "acting_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "The role they were acting in"
    },
    {
     "name": "outcome",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "passed · refused · overridden"
    },
    {
     "name": "unmet",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The conditions that failed, each with its id, its key and its message — this array is the body of the 409 verbatim, which is how the refusal names what is unmet without a sentence anywhere in a…"
    },
    {
     "name": "attribute_snapshot",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The loan attributes the gate was handed at that moment — appraisal paid, escrow contact provided, authorizations signed of total, track record status. So a refusal can be re-read a year later without…"
    },
    {
     "name": "override_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who overrode"
    },
    {
     "name": "override_role_id",
     "type": "uuid",
     "key": "fk",
     "ref": "roles",
     "note": "In which role — Management, for the Processing gate"
    },
    {
     "name": "override_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Mandatory on an override"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties it to the request"
    },
    {
     "name": "request_id",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The API request"
    }
   ],
   "constraints": [
    {
     "kind": "check",
     "name": "loan_gate_evaluations_outcome_check",
     "sql": "CHECK (outcome IN ('passed','refused','overridden'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "outcome",
      "values": [
       "passed",
       "refused",
       "overridden"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_gate_evaluations_check",
     "sql": "CHECK (outcome <> 'overridden' OR (override_by IS NOT NULL AND override_role_id IS NOT NULL AND override_reason IS NOT NULL))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "outcome"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "overridden"
        }
       },
       {
        "op": "and",
        "terms": [
         {
          "op": "is_not_null",
          "col": "override_by"
         },
         {
          "op": "is_not_null",
          "col": "override_role_id"
         },
         {
          "op": "is_not_null",
          "col": "override_reason"
         }
        ]
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_gate_evaluations_check1",
     "sql": "CHECK (outcome <> 'passed' OR unmet = '[]'::jsonb)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "outcome"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "passed"
        }
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "unmet"
        },
        "cmp": "=",
        "right": {
         "e": "lit",
         "value": "[]"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_gate_evaluations_subject_kind_check",
     "sql": "CHECK (subject_kind IN ('transition','action','generation'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "subject_kind",
      "values": [
       "transition",
       "action",
       "generation"
      ],
      "negated": false
     }
    },
    {
     "kind": "trigger",
     "name": "loan_gate_evaluations_append_only",
     "sql": "Insert-only: trigger refusing UPDATE and DELETE",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "The version whose gate definition was evaluated",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_gate_definition_id_fkey",
     "sql": "FOREIGN KEY (gate_definition_id) REFERENCES gate_definitions (id)  [derived from the column]",
     "note": "The gate that ran",
     "enforced": true,
     "columns": [
      "gate_definition_id"
     ],
     "refTable": "gate_definitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_attempted_by_fkey",
     "sql": "FOREIGN KEY (attempted_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who tried",
     "enforced": true,
     "columns": [
      "attempted_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_acting_role_id_fkey",
     "sql": "FOREIGN KEY (acting_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "The role they were acting in",
     "enforced": true,
     "columns": [
      "acting_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_override_by_fkey",
     "sql": "FOREIGN KEY (override_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who overrode",
     "enforced": true,
     "columns": [
      "override_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_gate_evaluations_override_role_id_fkey",
     "sql": "FOREIGN KEY (override_role_id) REFERENCES roles (id)  [derived from the column]",
     "note": "In which role — Management, for the Processing gate",
     "enforced": true,
     "columns": [
      "override_role_id"
     ],
     "refTable": "roles",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "loan 2026-0412, gate = pre_processing→processing, attempted 2026-09-04 16:20 by Sofia (Client Management), outcome = refused, unmet = [ { key: 'escrow_contact_provided', message: 'The escrow contact has not been provided' }, { key: 'all_authorizations_signed', message: '1 of 2 guarantor authorizations signed and received' } ], attribute_snapshot = { appraisal_invoice_paid: true, transaction_type: 'purchase', authorizations_signed: 1, authorizations_total…",
   "existing": "",
   "indexes": [
    "loan_id",
    "workflow_version_id",
    "gate_definition_id",
    "attempted_by",
    "acting_role_id",
    "override_by",
    "override_role_id"
   ],
   "triggers": [
    "append_only"
   ]
  },
  {
   "name": "loan_branches",
   "area": "instance",
   "kind": "runtime",
   "relation": "table",
   "purpose": "One row per side-track actually opened on a loan — this loan's appraisal, this loan's budget review, this loan's secondary appraisal — with when it opened, what it points at, and whether it is finished.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan this belongs to"
    },
    {
     "name": "workflow_branch_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_branches",
     "note": "Which configured side-track this is an instance of"
    },
    {
     "name": "entity_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which table the real work lives in — vendor_orders, approvals, document_packages"
    },
    {
     "name": "entity_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "The row itself — the vendor_orders id for this appraisal"
    },
    {
     "name": "state",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "open · complete · cancelled"
    },
    {
     "name": "opened_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it opened"
    },
    {
     "name": "opened_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who opened it — empty when an effect did"
    },
    {
     "name": "opened_by_transition_id",
     "type": "uuid",
     "key": "fk",
     "ref": "status_transitions",
     "note": "The move whose effect opened it — the One Send, for the appraisal"
    },
    {
     "name": "completed_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When the completion condition became true"
    },
    {
     "name": "completed_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who recorded the completing fact"
    },
    {
     "name": "cancel_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why it was cancelled, where it was"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties this to the request that caused it"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_branches_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "loan_branches_state_check",
     "sql": "CHECK (state IN ('open','complete','cancelled'))",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "in",
      "col": "state",
      "values": [
       "open",
       "complete",
       "cancelled"
      ],
      "negated": false
     }
    },
    {
     "kind": "check",
     "name": "loan_branches_check",
     "sql": "CHECK (state <> 'complete' OR completed_at IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "state"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "complete"
        }
       },
       {
        "op": "is_not_null",
        "col": "completed_at"
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_branches_check1",
     "sql": "CHECK (state <> 'cancelled' OR cancel_reason IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "state"
        },
        "cmp": "<>",
        "right": {
         "e": "lit",
         "value": "cancelled"
        }
       },
       {
        "op": "is_not_null",
        "col": "cancel_reason"
       }
      ]
     }
    },
    {
     "kind": "unique",
     "name": "loan_branches_loan_id_workflow_branch_id_entity_id_key",
     "sql": "UNIQUE (loan_id, workflow_branch_id, entity_id)",
     "note": "",
     "enforced": true,
     "columns": [
      "loan_id",
      "workflow_branch_id",
      "entity_id"
     ],
     "deferrable": false,
     "nullsNotDistinct": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_branches_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan this belongs to",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_branches_workflow_branch_id_fkey",
     "sql": "FOREIGN KEY (workflow_branch_id) REFERENCES workflow_branches (id)  [derived from the column]",
     "note": "Which configured side-track this is an instance of",
     "enforced": true,
     "columns": [
      "workflow_branch_id"
     ],
     "refTable": "workflow_branches",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_branches_opened_by_fkey",
     "sql": "FOREIGN KEY (opened_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who opened it — empty when an effect did",
     "enforced": true,
     "columns": [
      "opened_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_branches_opened_by_transition_id_fkey",
     "sql": "FOREIGN KEY (opened_by_transition_id) REFERENCES status_transitions (id)  [derived from the column]",
     "note": "The move whose effect opened it — the One Send, for the appraisal",
     "enforced": true,
     "columns": [
      "opened_by_transition_id"
     ],
     "refTable": "status_transitions",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_branches_completed_by_fkey",
     "sql": "FOREIGN KEY (completed_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who recorded the completing fact",
     "enforced": true,
     "columns": [
      "completed_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Loan 2026-0412 has two open rows the day the LOI is signed: the appraisal branch pointing at a vendor_orders row, opened by transition loi.issue; and the budget_review branch pointing at another, opened by the same move because the loan is Heavy Reno. Neither changes the loan's status. The gate on the way into Internal Review reads exactly these two rows.",
   "existing": "",
   "indexes": [
    "loan_id",
    "workflow_branch_id",
    "opened_by",
    "opened_by_transition_id",
    "completed_by"
   ],
   "triggers": []
  },
  {
   "name": "loan_overlay_states",
   "area": "instance",
   "kind": "runtime",
   "relation": "table",
   "purpose": "One row each time an overlay is put on a loan and taken off again — a hold, with who set it, why, who released it, and what stage and status the loan was sitting at underneath.",
   "columns": [
    {
     "name": "id",
     "type": "uuid",
     "key": "pk",
     "ref": "",
     "note": "Unique identifier"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan this belongs to"
    },
    {
     "name": "overlay_state_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_overlay_states",
     "note": "Which overlay — On-Hold today, and only On-Hold"
    },
    {
     "name": "started_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it went on"
    },
    {
     "name": "started_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who put it on — anyone may"
    },
    {
     "name": "start_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why"
    },
    {
     "name": "ended_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When it came off — empty while it is still on"
    },
    {
     "name": "ended_by",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "Who took it off — only Credit or Management may"
    },
    {
     "name": "end_reason",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Why it was released"
    },
    {
     "name": "stage_id_at_start",
     "type": "uuid",
     "key": "fk",
     "ref": "stages",
     "note": "The stage the loan was at, kept so the pipeline can still show it underneath"
    },
    {
     "name": "status_id_at_start",
     "type": "uuid",
     "key": "fk",
     "ref": "statuses",
     "note": "The status the loan was at"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Ties this to the request that caused it"
    }
   ],
   "constraints": [
    {
     "kind": "primary_key",
     "name": "loan_overlay_states_pkey",
     "sql": "PRIMARY KEY (id)",
     "note": "",
     "enforced": true,
     "columns": [
      "id"
     ]
    },
    {
     "kind": "check",
     "name": "loan_overlay_states_check",
     "sql": "CHECK (ended_at IS NULL OR ended_at >= started_at)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "ended_at"
       },
       {
        "op": "compare",
        "left": {
         "e": "col",
         "col": "ended_at"
        },
        "cmp": ">=",
        "right": {
         "e": "col",
         "col": "started_at"
        }
       }
      ]
     }
    },
    {
     "kind": "check",
     "name": "loan_overlay_states_check1",
     "sql": "CHECK (ended_at IS NULL OR ended_by IS NOT NULL)",
     "note": "",
     "enforced": true,
     "predicate": {
      "op": "or",
      "terms": [
       {
        "op": "is_null",
        "col": "ended_at"
       },
       {
        "op": "is_not_null",
        "col": "ended_by"
       }
      ]
     }
    },
    {
     "kind": "note",
     "name": "loan_overlay_states_note",
     "sql": "Supersedes the reserved, empty loan_holds table — same idea, one axis wider, and no migration cost because loan_holds has never held a row",
     "note": "same idea, one axis wider, and no migration cost because loan_holds has never held a row",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan this belongs to",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_overlay_state_id_fkey",
     "sql": "FOREIGN KEY (overlay_state_id) REFERENCES workflow_overlay_states (id)  [derived from the column]",
     "note": "Which overlay — On-Hold today, and only On-Hold",
     "enforced": true,
     "columns": [
      "overlay_state_id"
     ],
     "refTable": "workflow_overlay_states",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_started_by_fkey",
     "sql": "FOREIGN KEY (started_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who put it on — anyone may",
     "enforced": true,
     "columns": [
      "started_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_ended_by_fkey",
     "sql": "FOREIGN KEY (ended_by) REFERENCES users (id)  [derived from the column]",
     "note": "Who took it off — only Credit or Management may",
     "enforced": true,
     "columns": [
      "ended_by"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_stage_id_at_start_fkey",
     "sql": "FOREIGN KEY (stage_id_at_start) REFERENCES stages (id)  [derived from the column]",
     "note": "The stage the loan was at, kept so the pipeline can still show it underneath",
     "enforced": true,
     "columns": [
      "stage_id_at_start"
     ],
     "refTable": "stages",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "loan_overlay_states_status_id_at_start_fkey",
     "sql": "FOREIGN KEY (status_id_at_start) REFERENCES statuses (id)  [derived from the column]",
     "note": "The status the loan was at",
     "enforced": true,
     "columns": [
      "status_id_at_start"
     ],
     "refTable": "statuses",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "primary_key",
   "seedExample": "Eight rows, one per live loan sitting at 'Signed LOI On Hold' today: overlay on_hold, status_id_at_start=loi_signed, started_by the client manager, start_reason 'Sponsor pausing until the second property is under contract', ended_at empty. Pulse shows them rightmost with LOI Signed still readable underneath.",
   "existing": "",
   "indexes": [
    "loan_id",
    "overlay_state_id",
    "started_by",
    "ended_by",
    "stage_id_at_start",
    "status_id_at_start"
   ],
   "triggers": []
  },
  {
   "name": "events",
   "area": "instance",
   "kind": "audit",
   "relation": "table",
   "purpose": "The append-only audit trail — the existing Phase-1 table, extended so that a change to the configuration itself is recorded in exactly the same place and the same shape as a change to a loan.",
   "columns": [
    {
     "name": "id",
     "type": "bigint",
     "key": "pk",
     "ref": "",
     "note": "Sequence — existing"
    },
    {
     "name": "occurred_at",
     "type": "timestamptz",
     "key": "",
     "ref": "",
     "note": "When — existing"
    },
    {
     "name": "actor_kind",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "user · party · system — existing"
    },
    {
     "name": "actor_user_id",
     "type": "uuid",
     "key": "fk",
     "ref": "users",
     "note": "The staff member — existing"
    },
    {
     "name": "actor_party_id",
     "type": "uuid",
     "key": "fk",
     "ref": "parties",
     "note": "An outside party through the portal — existing"
    },
    {
     "name": "loan_id",
     "type": "uuid",
     "key": "fk",
     "ref": "loans",
     "note": "The loan, when there is one; empty for a configuration change — existing"
    },
    {
     "name": "entity_type",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which table — existing, and now also names configuration tables (stages, permission_grants, needs_rules, email_template_versions …)"
    },
    {
     "name": "entity_id",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Which row — existing"
    },
    {
     "name": "action",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "Existing, plus the configuration verbs: config_created, config_updated, config_deleted, version_cloned, version_validated, version_published, version_retired, migration_applied…"
    },
    {
     "name": "before",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The changed fields, before — existing"
    },
    {
     "name": "after",
     "type": "jsonb",
     "key": "",
     "ref": "",
     "note": "The changed fields, after — existing"
    },
    {
     "name": "correlation_id",
     "type": "uuid",
     "key": "",
     "ref": "",
     "note": "Groups everything one request caused — existing"
    },
    {
     "name": "request_id",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The API request — existing"
    },
    {
     "name": "note",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "The reason, when one was given — existing"
    },
    {
     "name": "workflow_version_id",
     "type": "uuid",
     "key": "fk",
     "ref": "workflow_versions",
     "note": "NEW — which version this change was to, or which version the loan was running under when the change happened. This one column is what makes the existing audit trail serve configuration as well."
    },
    {
     "name": "admin_surface_key",
     "type": "text",
     "key": "",
     "ref": "",
     "note": "NEW — which studio screen the change came from, when it came from one. 'Someone changed this in the permission matrix at 09:04' is a far more useful sentence than 'a row changed'."
    },
    {
     "name": "partner_visible",
     "type": "boolean",
     "key": "",
     "ref": "",
     "note": "NEW — whether this row belongs in the audit a capital partner can be shown. Configuration changes default to false; decisions, documents, emails and status changes default to true."
    }
   ],
   "constraints": [
    {
     "kind": "trigger",
     "name": "events_append_only",
     "sql": "Existing: never updated, never deleted. A trigger refuses both, and the table has no UPDATE or DELETE grant for the application role.",
     "note": "",
     "enforced": true,
     "trigger": "append_only"
    },
    {
     "kind": "note",
     "name": "events_note",
     "sql": "NEW: CREATE VIEW config_events AS SELECT * FROM events WHERE workflow_version_id IS NOT NULL AND loan_id IS NULL — so the studio's audit screen has a name to read from without a second…",
     "note": "so the studio's audit screen has a name to read from without a second…",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "note",
     "name": "events_note1",
     "sql": "A row is written for every configuration change by a per-table trigger, not by application code, because a change made by a script is exactly the change you most want recorded.",
     "note": "",
     "enforced": false,
     "reason": "a design note, not a constraint"
    },
    {
     "kind": "foreign_key",
     "name": "events_actor_user_id_fkey",
     "sql": "FOREIGN KEY (actor_user_id) REFERENCES users (id)  [derived from the column]",
     "note": "The staff member — existing",
     "enforced": true,
     "columns": [
      "actor_user_id"
     ],
     "refTable": "users",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "events_actor_party_id_fkey",
     "sql": "FOREIGN KEY (actor_party_id) REFERENCES parties (id)  [derived from the column]",
     "note": "An outside party through the portal — existing",
     "enforced": true,
     "columns": [
      "actor_party_id"
     ],
     "refTable": "parties",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "events_loan_id_fkey",
     "sql": "FOREIGN KEY (loan_id) REFERENCES loans (id)  [derived from the column]",
     "note": "The loan, when there is one; empty for a configuration change — existing",
     "enforced": true,
     "columns": [
      "loan_id"
     ],
     "refTable": "loans",
     "refColumns": [
      "id"
     ],
     "composite": false
    },
    {
     "kind": "foreign_key",
     "name": "events_workflow_version_id_fkey",
     "sql": "FOREIGN KEY (workflow_version_id) REFERENCES workflow_versions (id)  [derived from the column]",
     "note": "NEW — which version this change was to, or which version the loan was running under when the change happened. This one column is what makes the existing audit trail serve configuration as well.",
     "enforced": true,
     "columns": [
      "workflow_version_id"
     ],
     "refTable": "workflow_versions",
     "refColumns": [
      "id"
     ],
     "composite": false
    }
   ],
   "pkColumns": [
    "id"
   ],
   "pkSource": "marked",
   "seedExample": "occurred_at 2026-09-16 09:04, actor Priya (user), entity_type 'permission_grants', entity_id '118', action 'config_updated', before { role: 'management', field: 'loans.buy_rate', effect: 'read' }, after { role: 'management', field: 'loans.buy_rate', effect: 'hidden' }, workflow_version_id = draft v3, admin_surface_key = 'permission_matrix', note = 'Dan: nobody else, including Management.', partner_visible = false.",
   "existing": "events",
   "indexes": [
    "actor_user_id",
    "actor_party_id",
    "loan_id",
    "workflow_version_id"
   ],
   "triggers": [
    "append_only"
   ]
  }
 ],
 "external": [
  {
   "name": "capital_partners",
   "columns": [
    "id"
   ]
  },
  {
   "name": "document_packages",
   "columns": [
    "id"
   ]
  },
  {
   "name": "document_reviews",
   "columns": [
    "id"
   ]
  },
  {
   "name": "external_references",
   "columns": [
    "id"
   ]
  },
  {
   "name": "generated_documents",
   "columns": [
    "id"
   ]
  },
  {
   "name": "loan_parties",
   "columns": [
    "id"
   ]
  },
  {
   "name": "loans",
   "columns": [
    "id"
   ]
  },
  {
   "name": "messages",
   "columns": [
    "id"
   ]
  },
  {
   "name": "parties",
   "columns": [
    "id"
   ]
  },
  {
   "name": "users",
   "columns": [
    "id"
   ]
  }
 ],
 "audit": {
  "phase1Refs": [
   "capital_partners",
   "document_packages",
   "document_reviews",
   "external_references",
   "generated_documents",
   "loan_parties",
   "loans",
   "messages",
   "parties",
   "users"
  ],
  "unresolvedRefs": [
   {
    "table": "option_values",
    "constraint": "option_values_condition_id_fkey",
    "refTable": "display_conditions"
   },
   {
    "table": "requirement_lists",
    "constraint": "requirement_lists_workflow_id_fkey",
    "refTable": "workflows"
   }
  ],
  "unresolvedColumnRefs": [],
  "refsNotStated": [
   "condition_nodes.operator",
   "template_merge_refs.variant_id"
  ],
  "columnsAudited": 1556,
  "nullabilityDeclared": false,
  "abbreviated": [
   {
    "table": "workflow_effects",
    "name": "workflow_effects_check",
    "sql": "CHECK (effect_kind IN ('send_email','generate_document','order_vendor','open_review','set_field','open_branch','close_branch','regenerate_needs_list','release_needs_list','start_schedule','s…"
   },
   {
    "table": "workflow_effects",
    "name": "workflow_effects_check1",
    "sql": "CHECK ((anchor_kind = 'transition' AND transition_id IS NOT NULL AND stage_id IS NULL AND branch_id IS NULL) OR (anchor_kind IN ('stage_entry','stage_exit') AND stage_id IS NOT NULL AND…"
   },
   {
    "table": "computed_field_inputs",
    "name": "computed_field_inputs_check",
    "sql": "CHECK ( (input_kind = 'field' AND field_definition_id IS NOT NULL) OR (input_kind = 'computed_field' AND input_computed_field_id IS NOT NULL) OR (input_kind IN…"
   }
  ],
  "inheritedColumns": 121,
  "inheritanceMissing": []
 },
 "coverage": {
  "constraints": 803,
  "byKind": {
   "primary_key": {
    "total": 37,
    "enforced": 37
   },
   "unique": {
    "total": 83,
    "enforced": 83
   },
   "foreign_key": {
    "total": 383,
    "enforced": 379
   },
   "check": {
    "total": 255,
    "enforced": 251
   },
   "trigger": {
    "total": 19,
    "enforced": 16
   },
   "note": {
    "total": 26,
    "enforced": 0
   }
  },
  "enforced": 766,
  "declaredOnly": [
   {
    "table": "workflow_effects",
    "name": "workflow_effects_check",
    "sql": "CHECK (effect_kind IN ('send_email','generate_document','order_vendor','open_review','set_field','open_branch','close_branch','regenerate_needs_list','release_needs_list','start_schedule','s…",
    "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
   },
   {
    "table": "workflow_effects",
    "name": "workflow_effects_check1",
    "sql": "CHECK ((anchor_kind = 'transition' AND transition_id IS NOT NULL AND stage_id IS NULL AND branch_id IS NULL) OR (anchor_kind IN ('stage_entry','stage_exit') AND stage_id IS NOT NULL AND…",
    "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
   },
   {
    "table": "field_definitions",
    "name": "field_definitions_note",
    "sql": "DROPPED: UNIQUE (entity, field) — the single biggest blocker in the current schema, because it allows a field exactly one visibility rule for its whole life",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "field_definitions",
    "name": "field_definitions_note1",
    "sql": "DROPPED: visible_roles text[], editable_roles text[] — two arrays cannot say 'edit until LOI Signed, read after', so they move to the RBAC domain's grant rows keyed on this table's id",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "field_definitions",
    "name": "field_definitions_note2",
    "sql": "DROPPED: required_for text[] — becomes field_validations rows, so the rule can be conditional and can carry the wording of its own refusal",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "computed_field_inputs",
    "name": "computed_field_inputs_check",
    "sql": "CHECK ( (input_kind = 'field' AND field_definition_id IS NOT NULL) OR (input_kind = 'computed_field' AND input_computed_field_id IS NOT NULL) OR (input_kind IN…",
    "reason": "the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere"
   },
   {
    "table": "custom_field_values",
    "name": "custom_field_values_note",
    "sql": "REPLACED: UNIQUE (entity_type, entity_id, field_definition_id) — widened by the natural-key index below to allow repeating instances",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "role_parents",
    "name": "role_parents_note",
    "sql": "FK both columns ON DELETE RESTRICT — nothing here is deleted",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "permission_grants",
    "name": "permission_grants_check2",
    "sql": "CHECK exactly one subject column is filled for the declared subject_kind (role_id, user_id, principal_kind, or none for 'any')",
    "reason": "the design states this one in prose, not SQL"
   },
   {
    "table": "delegations",
    "name": "delegations_note",
    "sql": "period is GENERATED ALWAYS AS tstzrange(starts_at, ends_at, '[)') STORED",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "portal_links",
    "name": "portal_links_note",
    "sql": "EXTENSION of the existing table: role_id, role_kind, scope_party_id, workflow_version_id, revoked_by and revoked_reason are added",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "loan_policy_attributes",
    "name": "loan_policy_attributes_relation",
    "sql": "A VIEW over loans, loan_assignments (open rows only), findings, no_fly_matches, no_fly_overrides and loan_holds",
    "reason": "a view, not a table — it has no rows of its own"
   },
   {
    "table": "loan_policy_attributes",
    "name": "loan_policy_attributes_note",
    "sql": "Every column here must be referenced by at least one permission_conditions.reads_attributes entry, or it is dead weight; and every attribute a condition names must exist here, or publish…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "loan_policy_attributes",
    "name": "loan_policy_attributes_note1",
    "sql": "No column may be added without a policy test that exercises it",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "requirement_policy_attributes",
    "name": "requirement_policy_attributes_relation",
    "sql": "A VIEW over loan_requirements and requirement_types",
    "reason": "a view, not a table — it has no rows of its own"
   },
   {
    "table": "requirement_policy_attributes",
    "name": "requirement_policy_attributes_note",
    "sql": "The three internal review states are present here because conditions need them; they are never present in any grant whose subject resolves to a party, and a policy test asserts that",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "effective_permissions",
    "name": "effective_permissions_relation",
    "sql": "A MATERIALIZED VIEW, refreshed inside the transaction that publishes a workflow version and at no other time — never on a request path",
    "reason": "a view, not a table — it has no rows of its own"
   },
   {
    "table": "effective_permissions",
    "name": "effective_permissions_note",
    "sql": "A publish that would produce a row with effect 'edit' or 'allow' on a resource marked is_sensitive, for a role with no explicit grant, is refused — the expansion is where an over-broad…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "permission_grant_revisions",
    "name": "permission_grant_revisions_note",
    "sql": "FK to permission_grants ON DELETE RESTRICT — grants are deactivated, never removed, so the history never dangles",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "permission_decisions",
    "name": "permission_decisions_note",
    "sql": "Retention: refusals and override uses are kept for the life of the loan; successful decisions are sampled at one in a hundred and pruned at ninety days. This table explains refusals —…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "permission_policy_tests",
    "name": "permission_policy_tests_note",
    "sql": "Publish procedure: a workflow version cannot move to state 'published' unless every active must_pass test for that workflow passed in the run recorded on the publish revision",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "permission_policy_tests",
    "name": "permission_policy_tests_note1",
    "sql": "A permission_resource marked is_sensitive with no test naming it blocks publish — the sealed-resource rule is powerful enough that it must not be trusted to a review",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "condition_nodes",
    "name": "condition_nodes_operator_fkey",
    "sql": "FOREIGN KEY (operator) REFERENCES ? (id)  [derived from the column]",
    "reason": "the design marks this column as a foreign key but does not say what it references"
   },
   {
    "table": "gate_overrides",
    "name": "gate_overrides_declared_trigger",
    "sql": "TRIGGER: refuse the insert unless granted_role_key is one of the policy's allowed roles and the reason meets reason_min_length",
    "reason": "a cross-table trigger the design states in prose"
   },
   {
    "table": "rule_simulations",
    "name": "rule_simulations_note",
    "sql": "A simulation never writes to loans, never sends, never generates — the evaluator runs with the outbox disabled",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "email_template_versions",
    "name": "email_template_versions_declared_trigger",
    "sql": "Trigger: body_template must be NOT NULL unless the parent template's send_mode is 'manual' (cross-table, so it cannot be a CHECK)",
    "reason": "a cross-table trigger the design states in prose"
   },
   {
    "table": "template_merge_refs",
    "name": "template_merge_refs_variant_id_fkey",
    "sql": "FOREIGN KEY (variant_id) REFERENCES ? (id)  [derived from the column]",
    "reason": "the design marks this column as a foreign key but does not say what it references"
   },
   {
    "table": "template_validations",
    "name": "template_validations_declared_trigger",
    "sql": "Trigger on email_template_versions: published_at may only be set when no row for the latest run_id on that version has blocking = true and cleared_at IS NULL",
    "reason": "a cross-table trigger the design states in prose"
   },
   {
    "table": "version_migration_map",
    "name": "version_migration_map_note",
    "sql": "A validation check (code = migration_map_incomplete) refuses to mark the migration 'ready' while any object present in from_version is absent from this table",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "config_snapshots",
    "name": "config_snapshots_note",
    "sql": "The snapshot is built inside the publish transaction from the rows, never lazily afterwards; a snapshot that can be rebuilt on demand is a snapshot that can drift from the rows it claims to…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "admin_surfaces",
    "name": "admin_surfaces_note",
    "sql": "Honest scope: the screens themselves are code. These rows exist for exactly one reason — so that permission_grants can name them, and 'who may publish a workflow version' can be answered by…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "version_simulations",
    "name": "version_simulations_note",
    "sql": "The simulator resolves a draft the slow way — walking grants and conditions rather than reading effective_permissions — because a draft has no materialised rows. That is deliberate: the…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "loan_overlay_states",
    "name": "loan_overlay_states_note",
    "sql": "Supersedes the reserved, empty loan_holds table — same idea, one axis wider, and no migration cost because loan_holds has never held a row",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "events",
    "name": "events_note",
    "sql": "NEW: CREATE VIEW config_events AS SELECT * FROM events WHERE workflow_version_id IS NOT NULL AND loan_id IS NULL — so the studio's audit screen has a name to read from without a second…",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "events",
    "name": "events_note1",
    "sql": "A row is written for every configuration change by a per-table trigger, not by application code, because a change made by a script is exactly the change you most want recorded.",
    "reason": "a design note, not a constraint"
   },
   {
    "table": "option_values",
    "name": "option_values_condition_id_fkey",
    "sql": "FOREIGN KEY (condition_id) REFERENCES display_conditions (id)",
    "reason": "references display_conditions, which is neither one of the 101 tables nor one of the 59 in database/schema.sql"
   },
   {
    "table": "requirement_lists",
    "name": "requirement_lists_workflow_id_fkey",
    "sql": "FOREIGN KEY (workflow_id) REFERENCES workflows (id)",
    "reason": "references workflows, which is neither one of the 101 tables nor one of the 59 in database/schema.sql"
   }
  ]
 },
 "stats": {
  "areas": 9,
  "tables": 101,
  "columns": 1556,
  "constraints": 803
 },
 "generatedFrom": "14-dynamic-workflow.html"
};
