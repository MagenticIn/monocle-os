/* ============================================================================
   The demo warehouse, generated.

   240 invented loans, their stage history and their vendor orders. Seeded from
   a fixed constant, so `db:reset` produces the same warehouse every time and a
   number in the tutorial is the number you actually see.

   Nothing here is a real borrower. The client's own extract carries live loans
   with real names, addresses, amounts and rates, and is deliberately kept out
   of this repository.
   ============================================================================ */

/** mulberry32 — small, fast, and the same sequence on every machine. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAGES = [
  { name: 'Pre-Approval',       ord: 1, statuses: ['Credit Review', 'Pre-Pre-Approval Requested', 'Internal Approved', 'Pre-Approved', 'LOI Issued', 'LOI Signed'] },
  { name: 'Pre-Processing',     ord: 2, statuses: ['Pre-Processing'] },
  { name: 'Processing',         ord: 3, statuses: ['Processing'] },
  { name: 'Internal Review',    ord: 4, statuses: ['In Review', 'Items Requested', 'Approved'] },
  { name: 'Investor Review',    ord: 5, statuses: ['In Review', 'Items Requested', 'Approved', 'Conditionally Approved'] },
  { name: 'Approved / Closing', ord: 6, statuses: ['Docs Approved', 'Docs Sent', 'Docs Signed', 'Cleared to Close', 'Funded'] },
];

const LOS       = ['Ayala', 'Bennett', 'Castellanos', 'Doyle', 'Farrow', 'Ibrahim', 'Novak'];
const MANAGERS  = ['S. Brandt', 'T. Okafor', 'M. Rivera', 'J. Lindqvist', 'P. Nair'];
const SOURCES   = ['Fortress', 'SCIF', 'Churchill'];
const APPRAISERS = ['Cardinal Valuation', 'Westmark AMC', 'Britton & Hale', 'Lodestar Appraisal'];

const PLACES = [
  ['Phoenix','AZ'], ['Mesa','AZ'], ['Tucson','AZ'], ['Austin','TX'], ['Dallas','TX'], ['Houston','TX'],
  ['Tampa','FL'], ['Orlando','FL'], ['Jacksonville','FL'], ['Charlotte','NC'], ['Raleigh','NC'],
  ['Atlanta','GA'], ['Savannah','GA'], ['Nashville','TN'], ['Memphis','TN'], ['Columbus','OH'],
  ['Indianapolis','IN'], ['Boise','ID'], ['Las Vegas','NV'], ['Denver','CO'],
];
const STREETS = ['Alder','Bramble','Cedar Hollow','Dunmore','Elmhurst','Foxglove','Granby','Harlow',
  'Ironwood','Juniper','Kestrel','Larkspur','Marlow','Northgate','Orchard','Pembroke','Quarry',
  'Rosewood','Sable','Thornbury','Upland','Vireo','Windermere','Yarrow'];

const TRANSACTION = ['Purchase', 'Refinance', 'Cash-Out Refinance'];
const LOAN_TYPES  = ['Bridge', 'Fix & Flip', 'Ground-Up Construction', 'DSCR Rental', 'Stabilized Bridge'];
const PROPERTY    = ['Single Family', 'Duplex', '2-4 Unit', 'Multifamily 5+', 'Mixed Use', 'Townhome'];
const CHANNELS    = ['Broker', 'Direct', 'Repeat Client', 'Referral'];

const APPRAISAL_STATES = ['Not Ordered', 'Ordered', 'Inspection Scheduled', 'In Review', 'Delivered', 'Revision Requested'];
const BUDGET_STATES    = ['Not Ordered', 'Ordered', 'In Review', 'Delivered', 'Revision Requested'];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const startOfWeek = (d: Date) => addDays(d, -((d.getUTCDay() + 6) % 7));
const startOfMonth = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

export interface DemoWarehouse {
  loans: any[][];
  events: any[][];
  orders: any[][];
  loanColumns: string[];
  eventColumns: string[];
  orderColumns: string[];
}

export function generate(today = new Date(), count = 240, seed = 20260925): DemoWarehouse {
  const r = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  /** A 0..1 draw pulled toward zero — most loans are young, a few are old. */
  const skew = () => Math.pow(r(), 1.7);

  const loans: any[][] = [];
  const events: any[][] = [];
  const orders: any[][] = [];
  let orderId = 0;

  for (let i = 0; i < count; i++) {
    const loanId = 1000 + i;
    const loanNumber = `ML-${String(26000 + i)}`;
    const ageDays = Math.floor(skew() * 300) + 3;
    const opened = addDays(today, -ageDays);

    // How far a loan has travelled depends mostly on how long it has been open.
    const progress = Math.min(0.99, (ageDays / 190) * (0.55 + r() * 0.75));
    let stageIdx = Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length));
    // Most loans that reach Closing fund and leave the pipeline, so the tail
    // should be thin. Without this the oldest cohort all pile up in stage six
    // and the funnel comes out fatter at the end than at the start.
    if (stageIdx === STAGES.length - 1 && r() < 0.62) stageIdx = 1 + Math.floor(r() * 4);
    const stage = STAGES[stageIdx];
    const status = pick(stage.statuses);

    const onHold = r() < 0.06;
    const daysInStatus = Math.floor(skew() * (onHold ? 90 : 46)) + 1;

    const [city, state] = pick(PLACES);
    const source = r() < 0.45 ? 'Fortress' : r() < 0.7 ? 'SCIF' : 'Churchill';

    const total = Math.round((150_000 + Math.pow(r(), 1.8) * 4_350_000) / 5000) * 5000;
    const loanType = pick(LOAN_TYPES);
    const heavyRehab = loanType === 'Fix & Flip' || loanType === 'Ground-Up Construction';
    const holdback = heavyRehab ? Math.round(total * (0.15 + r() * 0.35) / 1000) * 1000 : (r() < 0.25 ? Math.round(total * r() * 0.12 / 1000) * 1000 : 0);
    const initial = total - holdback;
    const reserve = Math.round(total * (0.01 + r() * 0.035) / 500) * 500;

    // Rate moves with the capital source and the loan type, so a chart cut by
    // either of them shows something rather than noise.
    const base = source === 'Fortress' ? 10.25 : source === 'SCIF' ? 11.1 : 11.85;
    const rate = Math.round((base + (heavyRehab ? 0.85 : 0) + r() * 1.4) * 1000) / 1000;

    const ltv = Math.round((0.55 + r() * 0.25) * 1000) / 1000;
    const credit = 620 + Math.floor(Math.pow(r(), 0.8) * 180);

    const loiFunding = stageIdx >= 1 ? iso(addDays(opened, 9 + Math.floor(r() * 22))) : null;
    const targetSubmission = stageIdx >= 2 ? iso(addDays(opened, 24 + Math.floor(r() * 30))) : null;
    const targetFunding = stageIdx >= 2 ? iso(addDays(opened, 34 + Math.floor(r() * 40))) : null;

    const appraisal = stageIdx === 0 ? 'Not Ordered' : stageIdx >= 4 ? 'Delivered' : pick(APPRAISAL_STATES.slice(1));
    const budget = !heavyRehab ? 'Not Ordered' : stageIdx === 0 ? 'Not Ordered' : stageIdx >= 4 ? 'Delivered' : pick(BUDGET_STATES.slice(1));
    const outstanding = Math.max(0, Math.floor(r() * 5) - (stageIdx >= 4 ? 2 : 0));

    loans.push([
      loanId, loanNumber, pick(LOS), pick(MANAGERS), source,
      `${100 + Math.floor(r() * 8900)} ${pick(STREETS)} ${pick(['St','Ave','Rd','Ln','Way','Ct'])}`, city, state,
      stage.name, stage.ord, status, daysInStatus,
      pick(TRANSACTION), loanType, pick(PROPERTY), pick(CHANNELS),
      total, initial, holdback, reserve, rate, ltv, credit,
      targetSubmission, targetFunding, loiFunding, iso(opened),
      appraisal, appraisal === 'Not Ordered' ? null : pick(APPRAISERS),
      budget, outstanding === 0 ? 'Complete' : `Need ${outstanding}`,
      onHold, r() < 0.22,
    ]);

    // ── stage history ──────────────────────────────────────────────────────
    // One row each time the loan moved up a stage, spaced so the months show a
    // shape rather than a flat line.
    let cursor = opened;
    let from: string | null = null;
    for (let s = 0; s <= stageIdx; s++) {
      const st = STAGES[s];
      const dwell = s === 0 ? 0 : 4 + Math.floor(Math.pow(r(), 1.4) * 26);
      cursor = addDays(cursor, dwell);
      if (cursor > today) break;
      events.push([
        loanId, loanNumber, iso(cursor), iso(startOfWeek(cursor)), iso(startOfMonth(cursor)),
        from, st.name, st.ord, source, loans[loans.length - 1][2], total, s === 0 ? null : dwell,
      ]);
      from = st.name;
    }

    // ── vendor orders ──────────────────────────────────────────────────────
    const order = (kind: 'appraisal' | 'budget_review', stateName: string, vendor: string | null) => {
      if (stateName === 'Not Ordered') return;
      const ordered = addDays(opened, 5 + Math.floor(r() * 14));
      if (ordered > today) return;
      const promisedDays = kind === 'appraisal' ? 7 + Math.floor(r() * 9) : 4 + Math.floor(r() * 7);
      const promised = addDays(ordered, promisedDays);
      const delivered = stateName === 'Delivered'
        ? addDays(promised, Math.floor((r() < 0.62 ? -1 : 1) * Math.pow(r(), 1.5) * 11))
        : null;
      orders.push([
        ++orderId, loanId, loanNumber, kind, vendor ?? pick(APPRAISERS), stateName,
        iso(ordered), iso(promised), delivered ? iso(delivered) : null,
        delivered ? Math.round((delivered.getTime() - ordered.getTime()) / 86_400_000) : null,
        delivered ? Math.round((delivered.getTime() - promised.getTime()) / 86_400_000) : null,
        kind === 'appraisal' ? 550 + Math.floor(r() * 900) : 300 + Math.floor(r() * 450),
        source,
      ]);
    };
    order('appraisal', appraisal, loans[loans.length - 1][28] as string | null);
    order('budget_review', budget, 'Ridgeline Budget Review');
  }

  return {
    loans, events, orders,
    loanColumns: ['loan_id','loan_number','lo_last_name','client_manager','capital_source','property_street',
      'property_city','property_state','stage','stage_ordinal','status','days_in_current_status','transaction_type',
      'loan_type','property_type','channel','total_loan_amount','initial_loan_amount','holdback','interest_reserve',
      'note_rate','ltv','credit_score','target_submission_date','target_funding_date','loi_funding_date','opened_date',
      'appraisal_status','appraisal_company','budget_status','authorization_status','on_hold','repeat_borrower'],
    eventColumns: ['loan_id','loan_number','event_date','event_week','event_month','from_stage','to_stage',
      'stage_ordinal','capital_source','lo_last_name','loan_amount','days_in_from_stage'],
    orderColumns: ['order_id','loan_id','loan_number','kind','vendor','status','ordered_date','promised_date',
      'delivered_date','turnaround_days','days_late','fee','capital_source'],
  };
}
