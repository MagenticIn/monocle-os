-- ===========================================================================
-- Demo pipeline for the Pulse prototype.
--
-- Twenty-four INVENTED loans, written into the real tables so that
-- reporting.pulse computes them exactly as it would in production: the joins,
-- the authorization_status sub-view, and the calculated submission and funding
-- dates all do real work here.
--
-- The client's own pipeline extract carries 29 live loans with borrower names,
-- addresses, amounts and rates. It is deliberately kept out of this folder and
-- nothing below is a real borrower.
-- ===========================================================================

-- ── the process, as data ────────────────────────────────────────────────────
INSERT INTO stages (id, key, name, ordinal) VALUES
  ('a0000000-0000-4000-8000-000000000001','pre_approval',   'Pre-Approval',       1),
  ('a0000000-0000-4000-8000-000000000002','pre_processing', 'Pre-Processing',     2),
  ('a0000000-0000-4000-8000-000000000003','processing',     'Processing',         3),
  ('a0000000-0000-4000-8000-000000000004','internal_review','Internal Review',    4),
  ('a0000000-0000-4000-8000-000000000005','investor_review','Investor Review',    5),
  ('a0000000-0000-4000-8000-000000000006','closing',        'Approved / Closing', 6);

INSERT INTO statuses (id, stage_id, key, name, ordinal, is_terminal) VALUES
  ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','credit_review',              'Credit Review',                1,false),
  ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','pre_pre_approval_requested', 'Pre-Pre-Approval Requested',   2,false),
  ('b0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000001','internal_approved',          'Internal Approved',            3,false),
  ('b0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001','investor_approval_requested','Investor Approval Requested',  4,false),
  ('b0000000-0000-4000-8000-000000000005','a0000000-0000-4000-8000-000000000001','pre_approved',               'Pre-Approved',                 5,false),
  ('b0000000-0000-4000-8000-000000000006','a0000000-0000-4000-8000-000000000001','not_pre_approved',           'Not Pre-Approved',             6,true),
  ('b0000000-0000-4000-8000-000000000007','a0000000-0000-4000-8000-000000000001','loi_issued',                 'LOI Issued',                   7,false),
  ('b0000000-0000-4000-8000-000000000008','a0000000-0000-4000-8000-000000000001','loi_signed',                 'LOI Signed',                   8,false),
  ('b0000000-0000-4000-8000-000000000010','a0000000-0000-4000-8000-000000000002','pre_processing',             'Pre-Processing',               1,false),
  ('b0000000-0000-4000-8000-000000000020','a0000000-0000-4000-8000-000000000003','processing',                 'Processing',                   1,false),
  ('b0000000-0000-4000-8000-000000000030','a0000000-0000-4000-8000-000000000004','ir_in_review',               'In Review',                    1,false),
  ('b0000000-0000-4000-8000-000000000031','a0000000-0000-4000-8000-000000000004','ir_items_requested',         'Items Requested',              2,false),
  ('b0000000-0000-4000-8000-000000000032','a0000000-0000-4000-8000-000000000004','ir_approved',                'Approved',                     3,false),
  ('b0000000-0000-4000-8000-000000000040','a0000000-0000-4000-8000-000000000005','vr_in_review',               'In Review',                    1,false),
  ('b0000000-0000-4000-8000-000000000041','a0000000-0000-4000-8000-000000000005','vr_items_requested',         'Items Requested',              2,false),
  ('b0000000-0000-4000-8000-000000000042','a0000000-0000-4000-8000-000000000005','vr_approved',                'Approved',                     3,false),
  ('b0000000-0000-4000-8000-000000000043','a0000000-0000-4000-8000-000000000005','vr_conditionally_approved',  'Conditionally Approved',       4,false),
  ('b0000000-0000-4000-8000-000000000050','a0000000-0000-4000-8000-000000000006','docs_approved',              'Docs Approved',                1,false),
  ('b0000000-0000-4000-8000-000000000051','a0000000-0000-4000-8000-000000000006','docs_sent',                  'Docs Sent',                    2,false),
  ('b0000000-0000-4000-8000-000000000052','a0000000-0000-4000-8000-000000000006','docs_signed',                'Docs Signed',                  3,false),
  ('b0000000-0000-4000-8000-000000000053','a0000000-0000-4000-8000-000000000006','cleared_to_close',           'Cleared to Close',             4,false),
  ('b0000000-0000-4000-8000-000000000054','a0000000-0000-4000-8000-000000000006','funded',                     'Funded',                       5,false);

-- ── jurisdictions ───────────────────────────────────────────────────────────
-- attorney_required marks the nineteen states that get a Legal Kick-off, taken
-- verbatim from the reply filed 2026-09-15 in client-inputs/. Arizona is not
-- one of them, so no loan in this demo pipeline raises a Legal Kick-off.
INSERT INTO jurisdictions (state, name, attorney_required) VALUES
  ('AL','Alabama',true),
  ('AK','Alaska',false),
  ('AZ','Arizona',false),
  ('AR','Arkansas',false),
  ('CA','California',false),
  ('CO','Colorado',false),
  ('CT','Connecticut',true),
  ('DE','Delaware',true),
  ('FL','Florida',true),
  ('GA','Georgia',true),
  ('HI','Hawaii',false),
  ('ID','Idaho',false),
  ('IL','Illinois',false),
  ('IN','Indiana',false),
  ('IA','Iowa',false),
  ('KS','Kansas',false),
  ('KY','Kentucky',true),
  ('LA','Louisiana',true),
  ('ME','Maine',true),
  ('MD','Maryland',true),
  ('MA','Massachusetts',true),
  ('MI','Michigan',false),
  ('MN','Minnesota',false),
  ('MS','Mississippi',true),
  ('MO','Missouri',false),
  ('MT','Montana',false),
  ('NE','Nebraska',false),
  ('NV','Nevada',false),
  ('NH','New Hampshire',true),
  ('NJ','New Jersey',false),
  ('NM','New Mexico',false),
  ('NY','New York',true),
  ('NC','North Carolina',true),
  ('ND','North Dakota',true),
  ('OH','Ohio',false),
  ('OK','Oklahoma',false),
  ('OR','Oregon',false),
  ('PA','Pennsylvania',false),
  ('RI','Rhode Island',true),
  ('SC','South Carolina',true),
  ('SD','South Dakota',false),
  ('TN','Tennessee',false),
  ('TX','Texas',false),
  ('UT','Utah',false),
  ('VT','Vermont',true),
  ('VA','Virginia',false),
  ('WA','Washington',false),
  ('WV','West Virginia',true),
  ('WI','Wisconsin',false),
  ('WY','Wyoming',false),
  ('DC','District of Columbia',false);

-- ── staff ───────────────────────────────────────────────────────────────────
INSERT INTO users (id, email, first_name, last_name, display_name, title) VALUES
  ('c0000000-0000-4000-8000-000000000001','r.ayala@example.invalid',   'Renata','Ayala',   'R. Ayala',   'Loan Officer'),
  ('c0000000-0000-4000-8000-000000000002','t.nwosu@example.invalid',   'Tobi',  'Nwosu',   'T. Nwosu',   'Loan Officer'),
  ('c0000000-0000-4000-8000-000000000003','m.kestrel@example.invalid', 'Mira',  'Kestrel', 'M. Kestrel', 'Loan Officer'),
  ('c0000000-0000-4000-8000-000000000011','s.brandt@example.invalid',  'Sofia', 'Brandt',  'S. Brandt',  'Client Manager'),
  ('c0000000-0000-4000-8000-000000000012','p.oyelaran@example.invalid','Priya', 'Oyelaran','P. Oyelaran','Client Manager');

-- ── capital partners and vendors ────────────────────────────────────────────
INSERT INTO parties (id, party_type, display_name) VALUES
  ('d0000000-0000-4000-8000-000000000001','organization','Fortress'),
  ('d0000000-0000-4000-8000-000000000002','organization','SCIF'),
  ('d0000000-0000-4000-8000-000000000003','organization','Churchill'),
  ('d0000000-0000-4000-8000-000000000011','organization','Sunbelt AMC'),
  ('d0000000-0000-4000-8000-000000000012','organization','Pinnacle AMC'),
  ('d0000000-0000-4000-8000-000000000013','organization','Build Analysis');

INSERT INTO capital_partners (id, party_id, code, name) VALUES
  ('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','Fortress', 'Fortress'),
  ('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','SCIF',     'SCIF'),
  ('e0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003','Churchill','Churchill');

-- the one requirement type the authorization_status view keys on
INSERT INTO requirement_types (id, key, label, group_key, per_guarantor, borrower_facing, internal) VALUES
  ('f0000000-0000-4000-8000-000000000001','authorization','Authorization','guarantor',true,true,false);
