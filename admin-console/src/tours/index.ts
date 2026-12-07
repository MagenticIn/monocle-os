/* The two tours, as data.

   The design has no table for these — `admin_surfaces` says plainly that "the
   screens themselves are code" — so they live here rather than pretending to be
   configuration. What they are not is a recording: every step either clicks a
   real control or calls the handler that control calls, so each one writes
   through the same kernel as a person would and shows up in the history
   afterwards.

   Each tour ends where the change lands, not where the form was submitted. */

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** A CSS selector to spotlight. Omitted for a step that is just a sentence. */
  target?: string;
  placement?: 'center';
  /** Performed before the callout appears. */
  action?:
    | { do: 'go'; view: string }
    | { do: 'click'; target: string }
    | { do: 'command'; name: string; args?: unknown };
  /** Do not show the step until this appears. */
  waitFor?: string;
  /** How long to dwell before auto-advancing, in milliseconds. */
  settle?: number;
}

export interface Tour {
  key: string;
  title: string;
  subtitle: string;
  steps: TourStep[];
}

export const TOURS: Tour[] = [
  {
    key: 'new-requirement',
    title: 'Ask the borrower for something new',
    subtitle: 'A new item, the rule that decides who has to provide it, and the list rebuilding — end to end.',
    steps: [
      {
        id: 'intro', placement: 'center',
        title: 'This is not a recording',
        body: 'Every step clicks a real control or calls the handler behind one. The rows it writes are real rows, refused by the same constraints as anything else, and they are in the history when it finishes. Pause at any point and take over.',
        settle: 2600,
      },
      {
        id: 'open',
        title: 'The Needs List',
        body: 'The left column describes a loan. The middle holds every rule. The right is the list that loan would be asked for. Nothing here is written in code — each rule is a row saying what to add and when.',
        action: { do: 'go', view: 'needs' },
        waitFor: '[data-tour="needs-dials"]',
        target: '[data-tour="needs-dials"]',
        settle: 2400,
      },
      {
        id: 'dials',
        title: 'A multifamily loan',
        body: 'Set the property type to MFR. Watch the rules in the middle: some light up, some go dark, and each says why either way.',
        action: { do: 'command', name: 'needs.setDial', args: { key: 'property_type', value: 'MFR' } },
        target: '[data-tour="needs-dials"]',
        settle: 2200,
      },
      {
        id: 'add-type',
        title: 'The new item',
        body: 'A flood elevation certificate. This is a row in the catalogue of everything Spreo can ask for — what it is called internally, what the client sees, which group it belongs in, and whether a prior copy can be offered instead.',
        action: { do: 'command', name: 'needs.addRequirement' },
        target: '[data-tour="needs-rules"]',
        settle: 2600,
      },
      {
        id: 'add-rule',
        title: 'And the rule that asks for it',
        body: 'The item exists; nothing asks for it yet. This writes the condition — property type is MFR — and the rule that adds the item when it holds. The sentence beside it is mandatory: a rule that cannot explain itself is not allowed.',
        action: { do: 'command', name: 'needs.addRule' },
        target: '[data-tour="needs-rules"]',
        settle: 3000,
      },
      {
        id: 'firing',
        title: 'It fires',
        body: 'The new rule is green, because the loan on the left is multifamily. Set the property type to SFR and it goes dark — the same rule, the same row, a different loan.',
        target: '[data-tour="needs-rules"]',
        settle: 2400,
      },
      {
        id: 'list',
        title: 'On the list',
        body: 'The item is now in the list on the right, with the reason it is there. Change nothing else and it is already true of every multifamily loan.',
        target: '[data-tour="needs-list"]',
        settle: 2400,
      },
      {
        id: 'build',
        title: 'Rebuilding a list that already exists',
        body: 'A loan mid-process has a list already. Rebuilding adds what is now needed and retires what is not — and never removes something the client has already sent. The diff says which is which.',
        action: { do: 'command', name: 'needs.build' },
        target: '[data-tour="needs-list"]',
        settle: 3000,
      },
      {
        id: 'done', placement: 'center',
        title: 'That was the whole path',
        body: 'An item, a condition, a rule, and a rebuild — four rows, no release. The Needs List catalogue is not versioned in this schema, so unlike the loan screen this took effect the moment it was written. That is worth knowing, and it is on the Audit screen as a finding.',
        settle: 3400,
      },
    ],
  },

  {
    key: 'why-hidden',
    title: 'Find out why a field is hidden',
    subtitle: 'One field, one role, one stage — and the grant that decided it, with the ones it beat.',
    steps: [
      {
        id: 'intro', placement: 'center',
        title: 'The question people actually ask',
        body: '"Why can\'t my client manager see the buy rate?" It has an exact answer, and it is not in anybody\'s head — it is the grant that won, at the depth it won by. This finds it.',
        settle: 2600,
      },
      {
        id: 'open',
        title: 'Who sees what',
        body: 'The grid is every role against every field. Useful for changing things, hopeless for answering one question — so there is a second view.',
        action: { do: 'go', view: 'access' },
        waitFor: '.segments',
        target: '.segments',
        settle: 2400,
      },
      {
        id: 'explain',
        title: 'Explain one answer',
        body: 'Pick a field, a stage and a role, and get the answer with its reasoning.',
        action: { do: 'command', name: 'access.mode', args: 'why' },
        waitFor: '[data-tour="explain-controls"]',
        target: '[data-tour="explain-controls"]',
        settle: 2200,
      },
      {
        id: 'pick',
        title: 'The buy rate, for a client manager',
        body: 'Internal Review, Client Management, the Buy Rate field. Three dropdowns, one question.',
        action: { do: 'command', name: 'access.explain', args: { role: 'client_management', field: 'buy_rate', stage: 'internal_review' } },
        target: '[data-tour="explain-verdict"]',
        settle: 2800,
      },
      {
        id: 'verdict',
        title: 'Hidden — and hidden means 404',
        body: 'Not greyed out, not empty: absent, and a request for it answers 404 rather than 403. The difference matters, because 403 tells you the field exists.',
        target: '[data-tour="explain-verdict"]',
        settle: 2800,
      },
      {
        id: 'chain',
        title: 'Every grant that could have applied',
        body: 'Most specific first, whether it applied or not. The one that won is marked, and the ones below it lost on depth — a grant written at the field beats one written at the group, which beats one written at the tab.',
        target: '[data-tour="explain-chain"]',
        settle: 3400,
      },
      {
        id: 'floor',
        title: 'And at the bottom, nothing',
        body: 'The last row is the default: everyone starts with no access to anything. That floor is a row rather than the absence of a row, which is why this screen can always name the reason.',
        target: '[data-tour="explain-chain"]',
        settle: 3000,
      },
      {
        id: 'real',
        title: 'The same answer, on a loan',
        body: 'Act as Priya in Client Management on a real loan, and the Buy Rate is not on the screen. Same resolver, same grants — the loan screen is not a second implementation of this.',
        action: { do: 'go', view: 'loan' },
        waitFor: '[data-tour="loan-role"]',
        target: '[data-tour="loan-role"]',
        settle: 3000,
      },
      {
        id: 'done', placement: 'center',
        title: 'Nothing was hard-coded',
        body: 'No branch in the software says "client managers cannot see the buy rate". A row says it, at a depth, and this screen reads the row back.',
        settle: 3000,
      },
    ],
  },
];
