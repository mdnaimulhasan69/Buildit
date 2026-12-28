/**
 * The features of the project plan (the SRS) that are not built yet, or only partly built.
 *
 * The "Coming soon" previews, the Roadmap page and the "What's next" box on the Dashboard all
 * read this one list, so the words are the same everywhere. Nothing here talks to the server.
 * When a feature becomes real, take it out of this list and move it to WORKING_TODAY.
 */

export type FeatureStatus = 'partly' | 'planned';
export type FeatureGroup = 'sites' | 'together' | 'extras' | 'account';

export interface PlannedFeature {
  /** Short code used by the buttons, e.g. "publish" */
  id: string;
  name: string;
  /** A short name for small buttons */
  short: string;
  /** The part of the project plan this feature belongs to, e.g. "4A" */
  part: string;
  status: FeatureStatus;
  group: FeatureGroup;
  summary: string;
  willDo: string[];
  /** What already works today. Only for features that are partly built. */
  today?: string;
}

export const ROADMAP_AS_OF = '28 December 2026';

export const STATUS_LABEL: Record<FeatureStatus, string> = {
  partly: 'Partly built',
  planned: 'Coming soon'
};

export const GROUP_ORDER: FeatureGroup[] = ['sites', 'together', 'extras', 'account'];

export const GROUP_LABEL: Record<FeatureGroup, string> = {
  sites: 'Publishing and forms',
  together: 'Working together',
  extras: 'Smart and extra tools',
  account: 'Your account'
};

export const PLANNED_FEATURES: PlannedFeature[] = [
  {
    id: 'publish',
    name: 'Publish and share a site',
    short: 'Publish',
    part: '4A',
    status: 'partly',
    group: 'sites',
    summary: 'Put a finished site on the internet with its own link, and take it down again whenever you like.',
    willDo: [
      'A Publish button in the editor, with Private, Team or Public visibility.',
      'A public link such as /p/my-site that anyone can open.',
      'Unpublish at any time. An administrator can also take a site down.'
    ],
    today: 'Public pages already work for the 7 demo sites in the Showcase. The Publish button itself is not built yet.'
  },
  {
    id: 'export-code',
    name: 'Download your site\u2019s code',
    short: 'Download code',
    part: '4A',
    status: 'planned',
    group: 'sites',
    summary: 'Get your site as a ZIP file that you can host anywhere.',
    willDo: [
      'One click makes a ZIP with the HTML and CSS of your site.',
      'The code is cleaned on the server first, so unsafe scripts are removed.',
      'Works for a draft and for a published site.'
    ]
  },
  {
    id: 'forms',
    name: 'Forms and responses',
    short: 'Forms',
    part: '4B',
    status: 'planned',
    group: 'sites',
    summary: 'Add a contact form to a site and read what visitors send.',
    willDo: [
      'Drop a form into a page, with a thank-you message of your choice.',
      'See every answer in a table in your dashboard.',
      'Download the answers as a CSV file. Spam is slowed down to 10 sends a minute.'
    ]
  },
  {
    id: 'confirmation-email',
    name: 'Confirmation emails',
    short: 'Confirmation emails',
    part: '4C',
    status: 'planned',
    group: 'sites',
    summary: 'Send an email automatically when someone fills in a form.',
    willDo: [
      'The visitor gets a short thank-you email.',
      'The site owner gets a note that a new answer arrived.',
      'Sent through an email service, so no mail server is needed.'
    ]
  },
  {
    id: 'live-editing',
    name: 'Edit together, live',
    short: 'Live editing',
    part: '3B',
    status: 'planned',
    group: 'together',
    summary: 'Several people work on the same page at the same time.',
    willDo: [
      'Up to 5 editors on one project at once.',
      'See each person\u2019s cursor and who is online.',
      'Changes show up on everyone\u2019s screen as they happen.'
    ]
  },
  {
    id: 'chat',
    name: 'Project chat and direct messages',
    short: 'Chat',
    part: '3C',
    status: 'planned',
    group: 'together',
    summary: 'Talk to your team without leaving BuildIt.',
    willDo: [
      'A chat inside the editor for each project.',
      'Direct messages between two people.',
      'A limit of 20 messages a minute keeps it calm.'
    ]
  },
  {
    id: 'notifications',
    name: 'Notification bell',
    short: 'Notifications',
    part: '3C',
    status: 'planned',
    group: 'together',
    summary: 'A bell in the top bar that tells you what is new.',
    willDo: [
      'Team invitations, new messages and new form answers appear in one list.',
      'The list refreshes by itself, with no page reload.',
      'Click a message to jump to the right place.'
    ]
  },
  {
    id: 'ai-helper',
    name: 'AI assistant',
    short: 'AI assistant',
    part: '5A',
    status: 'planned',
    group: 'extras',
    summary: 'Ask for help with the words and the layout of your page.',
    willDo: [
      'Suggests headings, text and section layouts.',
      'Runs on the server, so the secret key never reaches your browser.',
      'Limited to 30 requests per person per day. The limit resets at midnight, Dhaka time.'
    ]
  },
  {
    id: 'reviews',
    name: 'Ratings and reviews',
    short: 'Reviews',
    part: '5C',
    status: 'planned',
    group: 'extras',
    summary: 'Rate templates and published sites from 1 to 5 stars and leave a comment.',
    willDo: [
      'A star rating with a short written review.',
      'The average rating is shown on each card.',
      'Owners are told when someone reviews their work.'
    ]
  },
  {
    id: 'paid-templates',
    name: 'Paid templates (test payments)',
    short: 'Paid templates',
    part: '5B',
    status: 'planned',
    group: 'extras',
    summary: 'Premium templates that you buy with test money. No real payment is ever taken.',
    willDo: [
      'Pay in the payment gateway\u2019s sandbox (test mode) for a 100 BDT sample template.',
      'The server checks the payment confirmation before it unlocks the template.',
      'A purchase history for each person.'
    ]
  },
  {
    id: 'pdf-tools',
    name: 'PDF tools',
    short: 'PDF tools',
    part: '5D',
    status: 'planned',
    group: 'extras',
    summary: 'Merge, split and convert PDF files right in your browser.',
    willDo: [
      'Merge several PDFs into one, or split one into pages.',
      'Turn images into a PDF, or a PDF into images.',
      'Your files stay on your computer. Nothing is uploaded.'
    ]
  },
  {
    id: 'delete-account',
    name: 'Delete my account',
    short: 'Delete account',
    part: '6A',
    status: 'planned',
    group: 'account',
    summary: 'Remove your account and your data yourself.',
    willDo: [
      'A clear warning before anything is removed.',
      'If you are the Host of a team, you must hand the team over first.',
      'Your profile and your projects are removed.'
    ]
  }
];

/** What works today (kept in step with the "What works today" table in README.md). */
export const WORKING_TODAY: string[] = [
  'Register and log in with email and password, or with Google',
  'Profile with name, bio, picture and social links, and a public profile page',
  '7 starter templates with a live preview. Use one, or join several into one project',
  'Drag-and-drop editor with free placement, undo and redo, and phone, tablet and desktop views',
  'Autosave every 60 seconds and 20 saved versions that you can restore',
  'Teams with Host, Editor and Viewer roles, and projects shared with a team',
  'Administrator panel: site numbers, all accounts, suspend and reinstate, and an audit log',
  'Home page and Showcase with 7 demo sites, the team and PCIU',
  'Privacy Policy and Terms of Service'
];

/** Things that are documents or measurements, not buttons. They are listed so nobody thinks they are done. */
export const STILL_TO_FINISH: { name: string; note: string }[] = [
  {
    name: 'Security check report',
    note: 'A written table of the security tests we ran (part 6A). Not written yet.'
  },
  {
    name: 'Performance measurements',
    note: 'Timings for page loads and saving (parts 6B and 7). Not measured yet.'
  }
];

/** The tools that appear in the editor's "More" menu (Publish has its own button). */
export const EDITOR_MENU_IDS = ['export-code', 'forms', 'live-editing', 'chat', 'ai-helper'] as const;

export function findPlannedFeature(id: string | null | undefined): PlannedFeature | undefined {
  if (!id) return undefined;
  return PLANNED_FEATURES.find((f) => f.id === id);
}

export function featuresInGroup(group: FeatureGroup): PlannedFeature[] {
  return PLANNED_FEATURES.filter((f) => f.group === group);
}
