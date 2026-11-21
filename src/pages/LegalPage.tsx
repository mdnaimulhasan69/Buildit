import React, { useEffect } from 'react';

export type LegalKind = 'privacy' | 'terms';

interface LegalPageProps {
  kind: LegalKind;
  navigate: (path: string) => void;
}

interface Section {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

const UPDATED = '21 November 2026';

const PRIVACY: Section[] = [
  {
    title: 'Who we are',
    paragraphs: [
      'BuildIt is a no-code website builder made by Team BuildIt as the CSE-322 Software Engineering Sessional project at the Department of CSE, Port City International University (PCIU), Chattogram, Bangladesh. It is a student project made for learning. It is not a company or a commercial service.'
    ]
  },
  {
    title: 'What we collect',
    bullets: [
      'Account details: your name, the User ID you choose, your email address and your password. The password is kept only as a one-way hash, so nobody can read it.',
      'Optional profile details: a profile picture, a short bio and social links.',
      'If you use "Sign in with Google": Google tells us your name, your email address, your profile picture and your Google account number. We never receive your Google password, and we do not read your Gmail, contacts, Drive or any other Google data.',
      'Your work: the projects and pages you build and save, their saved versions, and the teams you create or join (team name, members and roles).',
      'Ordinary technical records that the hosting service keeps, such as the time of a request and error messages.'
    ]
  },
  {
    title: 'How we use it',
    paragraphs: [
      'We use your information only to create and run your account, log you in, save and show your projects, let teams work together, show your public profile, keep the service secure and fix problems. We do not sell your data and we do not show advertisements.'
    ]
  },
  {
    title: 'What other people can see',
    bullets: [
      'Your email address is private. It is never shown on your public profile.',
      'Your public profile shows your name, User ID, picture, bio and social links.',
      'People in your team can see your name and User ID.',
      'A site you publish can be seen by anyone who has its link.'
    ]
  },
  {
    title: 'Cookies and browser storage',
    paragraphs: [
      'BuildIt keeps a login token in your browser\'s local storage so that you stay logged in until you log out. We do not use advertising or tracking cookies. If you use Sign in with Google, a script from Google runs on the Log in and Register pages, and Google\'s own privacy policy covers it.'
    ]
  },
  {
    title: 'Where your data is kept',
    paragraphs: [
      'The site runs on Render and the database is on Neon (PostgreSQL). These services store data for us, and information travels to them over HTTPS. We share personal data only with these services and with Google for sign-in, or where the law requires it.'
    ]
  },
  {
    title: 'Keeping and deleting your data',
    paragraphs: [
      'We keep your data while your account exists. You can change your profile at any time on the Profile page. To have your account and its data corrected or deleted, contact Team BuildIt (see Contact below) and we will do it.'
    ]
  },
  {
    title: 'Changes to this policy',
    paragraphs: ['If we change this policy, the date at the top of the page changes too.']
  },
  {
    title: 'Contact',
    paragraphs: [
      'Team BuildIt, Department of CSE, Port City International University, Chattogram. Project manager: Md. Naimul Hasan.'
    ]
  }
];

const TERMS: Section[] = [
  {
    title: 'About BuildIt',
    paragraphs: [
      'BuildIt is a student project made for learning at Port City International University. It is offered as it is, without any promise that it will always be available or free of mistakes. Features may change, and the service may stop at any time.'
    ]
  },
  {
    title: 'Your account',
    bullets: [
      'Give true information when you register.',
      'Keep your password safe. You are responsible for what happens in your account.',
      'Your User ID cannot be changed after you register.'
    ]
  },
  {
    title: 'Your content',
    paragraphs: [
      'What you build is yours. By saving or publishing it in BuildIt you allow us to store it and show it as needed to run the service, for example to show a site you published. Only add text, pictures and code that you have the right to use.'
    ]
  },
  {
    title: 'Rules',
    paragraphs: ['Please do not use BuildIt to:'],
    bullets: [
      'break the law or the rights of other people;',
      'publish content that is hateful, threatening, harassing or sexually explicit;',
      'spread malware, or make fake pages that copy a real organisation or person;',
      'try to enter other people\'s accounts, or to disturb or overload the service.'
    ]
  },
  {
    title: 'Teams',
    paragraphs: [
      'The Host of a team controls its members and their roles. Editors can change the team\'s projects. Viewers can only open and look at them. The Host can remove a member or hand the team to someone else at any time.'
    ]
  },
  {
    title: 'Payments',
    paragraphs: [
      'Payments in BuildIt run in test mode only. No real money is taken, so never type real card details into a BuildIt site.'
    ]
  },
  {
    title: 'Taking content down and ending an account',
    paragraphs: [
      'We may remove content, or suspend an account, that breaks these terms. You may stop using BuildIt at any time. Please keep your own copy of any work that matters to you.'
    ]
  },
  {
    title: 'Limits',
    paragraphs: [
      'Because BuildIt is a free student project, we cannot accept responsibility for losses that come from using it, as far as the law allows.'
    ]
  },
  {
    title: 'Changes and contact',
    paragraphs: [
      'If we change these terms, the date at the top of the page changes too. Questions go to Team BuildIt, Department of CSE, Port City International University, Chattogram. Project manager: Md. Naimul Hasan.'
    ]
  }
];

const PAGES: Record<LegalKind, { title: string; intro: string; sections: Section[]; other: { path: string; label: string } }> = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'This page explains what information BuildIt keeps about you, why, and who can see it.',
    sections: PRIVACY,
    other: { path: '/terms', label: 'Terms of Service' }
  },
  terms: {
    title: 'Terms of Service',
    intro: 'These are the simple rules for using BuildIt. By creating an account or using the site you agree to them.',
    sections: TERMS,
    other: { path: '/privacy', label: 'Privacy Policy' }
  }
};

export const LegalPage: React.FC<LegalPageProps> = ({ kind, navigate }) => {
  const page = PAGES[kind];

  useEffect(() => {
    const before = document.title;
    document.title = `${page.title} - BuildIt`;
    return () => {
      document.title = before;
    };
  }, [page.title]);

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="flex-1 w-full bg-slate-50 py-10 px-4" data-legal={kind}>
      <article className="mx-auto w-full max-w-3xl bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-10">
        <h1 className="text-3xl font-bold text-gray-900">{page.title}</h1>
        <p className="mt-1 text-sm text-gray-500">Last updated: {UPDATED}</p>
        <p className="mt-4 text-gray-700 leading-relaxed">{page.intro}</p>

        {page.sections.map((s, i) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-semibold text-gray-900">
              {i + 1}. {s.title}
            </h2>
            {s.paragraphs?.map((p) => (
              <p key={p} className="mt-2 text-gray-700 leading-relaxed">
                {p}
              </p>
            ))}
            {s.bullets && (
              <ul className="mt-2 list-disc pl-6 space-y-1.5 text-gray-700 leading-relaxed">
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <div className="mt-10 pt-6 border-t border-gray-200 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a href="/" onClick={go('/')} className="font-medium text-blue-700 hover:underline">
            Back to the home page
          </a>
          <a href={page.other.path} onClick={go(page.other.path)} className="font-medium text-blue-700 hover:underline">
            {page.other.label}
          </a>
        </div>
      </article>
    </div>
  );
};
