/* Generate loan INSERTs from the demo array in 16-pulse.html, so the seeded
   database and the prototype's own fixture cannot drift apart. */
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../16-pulse.html', import.meta.url), 'utf8');
const block = html.match(/const L = \(a\)=>\(\{[\s\S]*?\n\];/)[0];
const LOANS = new Function(block + '\nreturn LOANS;')();

const TXN  = {'Purchase':'purchase','C/O':'cash_out_refi','NCO':'no_cash_out_refi'};
const TYPE = {'Bridge':'bridge','Light Reno':'light_reno','Heavy Reno':'heavy_reno','GUC':'guc','DSCR':'dscr'};
const PROP = {'SFR':'sfr','2-4 Unit':'two_to_four','MFR':'mfr'};
const VP   = {'n/a':null,'':null,'Not Ordered':'not_ordered','Ordered':'ordered','Received':'received'};
const TR   = {'No Initial':'no_initial','Initial':'initial','Complete':'complete','':'no_initial'};
const LOU  = {'R. Ayala':'c0000000-0000-4000-8000-000000000001','T. Nwosu':'c0000000-0000-4000-8000-000000000002','M. Kestrel':'c0000000-0000-4000-8000-000000000003'};
const CMU  = {'S. Brandt':'c0000000-0000-4000-8000-000000000011','P. Oyelaran':'c0000000-0000-4000-8000-000000000012','':null};
const CAP  = {'Fortress':'e0000000-0000-4000-8000-000000000001','SCIF':'e0000000-0000-4000-8000-000000000002','Churchill':'e0000000-0000-4000-8000-000000000003'};
const AMC  = {'Sunbelt AMC':'d0000000-0000-4000-8000-000000000011','Pinnacle AMC':'d0000000-0000-4000-8000-000000000012','':null};
const STATUS = {
  'pre_approval':{'Credit Review':'b0000000-0000-4000-8000-000000000001','Pre-Pre-Approval Requested':'b0000000-0000-4000-8000-000000000002',
    'Investor Approval Requested':'b0000000-0000-4000-8000-000000000004','Pre-Approved':'b0000000-0000-4000-8000-000000000005','LOI Issued':'b0000000-0000-4000-8000-000000000007'},
  'pre_processing':{'Pre-Processing':'b0000000-0000-4000-8000-000000000010'},
  'processing':{'Processing':'b0000000-0000-4000-8000-000000000020'},
  'internal_review':{'In Review':'b0000000-0000-4000-8000-000000000030','Items Requested':'b0000000-0000-4000-8000-000000000031','Approved':'b0000000-0000-4000-8000-000000000032'},
  'investor_review':{'In Review':'b0000000-0000-4000-8000-000000000040','Items Requested':'b0000000-0000-4000-8000-000000000041','Conditionally Approved':'b0000000-0000-4000-8000-000000000043'},
  'closing':{'Docs Approved':'b0000000-0000-4000-8000-000000000050','Docs Sent':'b0000000-0000-4000-8000-000000000051','Docs Signed':'b0000000-0000-4000-8000-000000000052','Cleared to Close':'b0000000-0000-4000-8000-000000000053','Funded':'b0000000-0000-4000-8000-000000000054'},
};
const STAGE = {pre_approval:1,pre_processing:2,processing:3,internal_review:4,investor_review:5,closing:6};
const q = v => v===null||v===undefined||v==='' ? 'NULL' : "'"+String(v).replace(/'/g,"''")+"'";
const n = v => v===null||v===undefined||v==='' ? 'NULL' : Number(v);
const b = v => v ? 'true' : 'false';
const uuid = (p,i) => `${p}${String(i).padStart(12,'0')}`;

let out = ['-- 24 invented loans, generated from the prototype fixture by gen-loans.mjs\n'];
const loans=[], terms=[], vendors=[], reqs=[];
LOANS.forEach((l,i)=>{
  const id = uuid('10000000-0000-4000-8000-', i+1);
  const tid= uuid('11000000-0000-4000-8000-', i+1);
  const st = STATUS[l.stage][l.status];
  if (!st) throw new Error(`no status id for ${l.stage}/${l.status}`);
  loans.push(`  (${q(id)}, ${q(l.loan_number)}, ${q('a0000000-0000-4000-8000-'+String(STAGE[l.stage]).padStart(12,'0'))}, ${q(st)},`
    +` now() - interval '${l.days_in_status} days', ${q(LOU[l.lo])}, ${q(CMU[l.cm])}, ${q(CAP[l.capital_source])}, NULL,`
    +` ${q(l.address)}, ${q(l.city)}, ${q(l.state)}, ${q(TXN[l.transaction_type])}, ${q(TYPE[l.loan_type])}, ${q(PROP[l.property_type])}, 'direct',`
    +` ${q(l.target_submission)}, ${q(l.target_funding)}, ${q(l.loi_funding_date)}, ${q(l.psa_closing)},`
    +` ${q(VP[l.vom_status])}, ${q(VP[l.payoff_status])}, ${b(l.psa_closing)}, ${q(TR[l.track_record])},`
    +` ${b(l.portfolio_refi)}, ${b(l.repeat_borrower)}, ${b(l.insurance_paid)}, ${q(l.rate_lock_exp)})`);
  terms.push(`  (${q(tid)}, ${q(id)}, 1, ${q(l.stage_ord>=4?'final':'loi')}, ${n(l.total_loan)}, ${n(l.total_loan)}, 0, 0, ${n(l.note_rate)})`);
  const VN = {'None':'none','Budget':'budget','Plans':'plans','Budget & Plans':'budget_and_plans','':null};
  if (l.appraisal_status) vendors.push(`  (${q(uuid('12000000-0000-4000-8000-', i+1))}, ${q(id)}, 'appraisal', ${q(l.appraisal_status)},`
    +` ${q(AMC[l.appraisal_co])}, ${q(l.target_appraisal)}, ${q(l.target_appraisal)}, ${q(VN[l.appraisal_out])}, NULL, NULL)`);
  if (l.ba_status) vendors.push(`  (${q(uuid('13000000-0000-4000-8000-', i+1))}, ${q(id)}, 'budget_review', ${q(l.ba_status)},`
    +` ${q('d0000000-0000-4000-8000-000000000013')}, ${q(l.target_budget)}, ${q(l.target_budget)}, ${q(VN[l.ba_out])},`
    +` ${l.budget_to_appr ? "now() - interval '5 days'" : 'NULL'}, 'scrub')`);
  // authorizations: "Need N" comes from N sockets still not_received
  const need = l.auth_status==='Need 1' ? 1 : l.auth_status==='Need 2' ? 2 : 0;
  const total = l.auth_status ? Math.max(need, 1) + (need?0:1) : 0;
  for (let g=0; g<total; g++)
    reqs.push(`  (${q(id)}, 'f0000000-0000-4000-8000-000000000001', 'rule', ${g<need ? "'not_received'" : "'received'"})`);
});
out.push(`INSERT INTO loans (id, loan_number, stage_id, status_id, status_since, loan_officer_id, client_manager_id, capital_partner_id, current_terms_id,
  property_street, property_city, property_state, transaction_type, loan_type, property_type, channel,
  target_submission_date, target_funding_date, loi_funding_date, psa_closing_date,
  vom_status, payoff_status, escrow_contact_provided, track_record_status,
  portfolio_refinance, repeat_borrower, insurance_paid, rate_lock_expiration) VALUES\n${loans.join(',\n')};\n`);
out.push(`INSERT INTO loan_terms (id, loan_id, version, kind, total_loan_amount, initial_loan_amount, holdback, interest_reserve, note_rate) VALUES\n${terms.join(',\n')};\n`);
out.push(`UPDATE loans l SET current_terms_id = t.id FROM loan_terms t WHERE t.loan_id = l.id AND t.version = 1;\n`);
out.push(`INSERT INTO vendor_orders (id, loan_id, kind, status, vendor_party_id, promised_delivery_date, target_delivery_date, vendor_needs, sent_to_appraiser_at, review_type) VALUES\n${vendors.join(',\n')};\n`);
out.push(`INSERT INTO loan_requirements (loan_id, requirement_type_id, origin, submission_state) VALUES\n${reqs.join(',\n')};\n`);
writeFileSync(new URL('./seed-loans.sql', import.meta.url), out.join('\n'));
console.log(`${LOANS.length} loans · ${terms.length} terms · ${vendors.length} vendor orders · ${reqs.length} authorization sockets`);
