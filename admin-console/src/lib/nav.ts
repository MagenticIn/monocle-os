/* What the console is for, in the order somebody would actually do it.

   The first version of this navigation was a flat list of thirteen screens
   named after the nine areas of the design — Stage machine, Permutations,
   Label vocabulary, Conformance. Each name is exact and none of them says what
   the screen is for, so the only way to find anything was to already know the
   schema.

   So the list is now grouped by the question a person arrives with, and each
   entry says in one line what it does and what changes if you touch it. The
   design's own name for each thing is kept — on the screen, in a place you can
   find when you need it, and not in the navigation where it was the only thing
   you could read. */

export interface Screen {
  view: string;
  /** What a person would call it. */
  label: string;
  /** One line: what this screen is for. */
  purpose: string;
  /** What changing it does to a loan. Shown at the top, under "When you publish". */
  effect?: string;
  /** The same slot, for a screen where the sentence is not about publishing. */
  note?: string;
  /** The design's own name, kept for the people who want it. */
  technical?: string;
  /** The `admin_surfaces.key` this screen renders, where it renders one. */
  surface?: string;
  /** Hidden unless the detail level is Full. */
  advanced?: boolean;
}

export interface Section {
  key: string;
  label: string;
  hint?: string;
  screens: Screen[];
  advanced?: boolean;
}

export const SECTIONS: Section[] = [
  {
    key: 'start', label: 'Start here',
    screens: [
      {
        view: 'home', label: 'Overview',
        purpose: 'The loan journey, and anything that needs a decision',
      },
      {
        view: 'loan', label: 'Try it on a loan',
        purpose: 'Walk a real loan through the process you have configured',
        note: 'Nothing here is written in code. Every field, every move and every refusal comes from the screens below — change one and this changes with it.',
        technical: 'simulator', surface: 'simulator',
      },
    ],
  },
  {
    key: 'process', label: 'The process',
    hint: 'What happens to a loan, and in what order',
    screens: [
      {
        view: 'machine', label: 'How a loan moves',
        purpose: 'The six stages, the statuses inside them, and every legal move',
        effect: 'Adding a move makes it available on a loan immediately. Removing one takes it away — and the checker refuses a publish that would strand a loan somewhere it cannot leave.',
        technical: 'Stage machine · stages, statuses, status_transitions',
        surface: 'stage_editor',
      },
      {
        view: 'rules', label: 'What the system refuses',
        purpose: 'The four gates — what has to be true before a loan can move on',
        effect: 'Deleting a clause lets loans through that were held back yesterday. Changing the wording changes exactly what the person is told.',
        technical: 'Rules & gates · gate_definitions, conditions',
        surface: 'rule_builder',
      },
    ],
  },
  {
    key: 'screens', label: 'What people see',
    hint: 'The loan screen, and who may see which parts of it',
    screens: [
      {
        view: 'forms', label: 'The loan screen',
        purpose: 'The tabs, the groups on each tab, and all 169 fields',
        effect: 'A field added here appears on the loan with no release and no migration. Moving a group changes when it appears for everyone.',
        technical: 'Tabs & groups · Field catalogue',
        surface: 'form_builder',
      },
      {
        view: 'access', label: 'Who sees what',
        purpose: 'For each role, at each stage: hidden, read-only, editable or required',
        effect: 'This decides what every person in the business can see and change. A grant written here takes effect on every loan running this version.',
        technical: 'Permission matrix · permission_grants',
        surface: 'permission_matrix',
      },
    ],
  },
  {
    key: 'asking', label: 'What we ask for',
    hint: 'The Needs List, and everything that goes out',
    screens: [
      {
        view: 'needs', label: 'The Needs List',
        purpose: 'The rules that decide what each loan has to provide',
        effect: 'Turn a dial and the list changes. A rebuild never removes something the client has already sent.',
        technical: 'Needs List designer · needs_rules, requirement_types',
        surface: 'requirement_catalogue',
      },
      {
        view: 'messages', label: 'What we send',
        purpose: 'Every email and the LOI, and the words the client sees',
        effect: 'Changing a subject or a body changes what goes out on the next send. A template naming something that does not exist cannot be published.',
        technical: 'Templates · Label vocabulary',
        surface: 'template_editor',
      },
    ],
  },
  {
    key: 'release', label: 'Releasing a change',
    hint: 'Nothing you have changed reaches a loan until you publish',
    screens: [
      {
        view: 'versions', label: 'Versions',
        purpose: 'Which processes exist, which version each is on, and which loan runs which',
        effect: 'A loan pins the version it started on, so publishing never moves a loan already in flight.',
        technical: 'Workflows · Selector',
        surface: 'workflow_builder',
      },
      {
        view: 'publish', label: 'Check and publish',
        purpose: 'What is wrong, what has changed since the live version, and going live',
        effect: 'Publishing is refused while anything is wrong. A warning can be accepted, but only with a reason.',
        technical: 'Publish console · config_snapshots, version_validations',
        surface: 'publish_console',
      },
      {
        view: 'migrate', label: 'Loans already running',
        purpose: 'Move loans in flight onto a newer version — or find out why one cannot come',
        effect: 'Publishing never moves a loan by itself. This does, one loan at a time, and only where somebody has agreed to that loan moving.',
        technical: 'version_migrations, version_migration_map, version_migration_loans',
        surface: 'publish_console',
      },
    ],
  },
  {
    key: 'under', label: 'Under the hood', advanced: true,
    hint: 'The engineering view. Nothing here is needed to run the process',
    screens: [
      {
        view: 'seeded', label: 'What is loaded', advanced: true,
        purpose: 'Where everything on these screens came from',
      },
      {
        view: 'schema', label: 'Tables', advanced: true,
        purpose: 'All 101 tables, every column, every constraint',
      },
      {
        view: 'coverage', label: 'What is enforced', advanced: true,
        purpose: 'Which of the design’s constraints this console actually applies',
      },
      {
        view: 'audit', label: 'What the design left open', advanced: true,
        purpose: 'References that do not resolve, and numbers the record states twice',
      },
      {
        view: 'events', label: 'History', advanced: true,
        purpose: 'Every change anybody has made, and every one that was refused',
      },
      {
        view: 'conformance', label: 'Self-check', advanced: true,
        purpose: 'Sixty-five attempts to break the rules, and what stopped each one',
      },
    ],
  },
];

export const ALL_SCREENS: Screen[] = SECTIONS.flatMap(s =>
  s.screens.map(x => ({ ...x, advanced: x.advanced ?? s.advanced })));

export const screenFor = (view: string): Screen | undefined =>
  ALL_SCREENS.find(s => s.view === view);

/* The old addresses still work. Somebody's bookmark should not break because
   the navigation was reorganised. */
export const ALIASES: Record<string, string> = {
  workflows: 'versions', selector: 'versions',
  fields: 'forms', matrix: 'access', explorer: 'access',
  templates: 'messages', vocabulary: 'messages',
};

export type DetailLevel = 'simple' | 'full';

export function loadDetail(): DetailLevel {
  try {
    return localStorage.getItem('monocle.detail') === 'full' ? 'full' : 'simple';
  } catch { return 'simple'; }
}
export function saveDetail(level: DetailLevel): void {
  try { localStorage.setItem('monocle.detail', level); } catch { /* private window */ }
}
