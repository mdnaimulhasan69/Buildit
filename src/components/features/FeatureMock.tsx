import React from 'react';

/**
 * Small pictures of how each feature will look. They are only pictures: plain boxes with
 * sample words, nothing in them can be clicked, and nothing is saved or sent.
 * The dialog that shows them marks them "Sample data".
 */
export const FeatureMock: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'publish':
      return (
        <div className="space-y-2 text-xs">
          <div className="flex gap-1.5">
            {['Private', 'Team', 'Public'].map((label) => (
              <span
                key={label}
                className={`px-2.5 py-1 rounded-md border ${
                  label === 'Public' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300'
                }`}
              >
                {label}
              </span>
            ))}
          </div>
          <div className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 font-mono text-gray-700">/p/sample-cafe</div>
          <div className="inline-block rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white">Publish site</div>
        </div>
      );

    case 'export-code':
      return (
        <div className="space-y-1.5 text-xs">
          {[
            ['index.html', '3 KB'],
            ['style.css', '2 KB'],
            ['images/logo.png', '18 KB']
          ].map(([name, size]) => (
            <div key={name} className="flex justify-between rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700">
              <span className="font-mono">{name}</span>
              <span className="text-gray-400">{size}</span>
            </div>
          ))}
          <div className="inline-block rounded-md bg-gray-800 px-3 py-1.5 font-semibold text-white">Download sample-cafe.zip</div>
        </div>
      );

    case 'forms':
      return (
        <div className="space-y-2 text-xs">
          <div className="overflow-hidden rounded-md border border-gray-200 bg-white">
            <div className="grid grid-cols-3 gap-2 bg-gray-100 px-2.5 py-1.5 font-semibold text-gray-600">
              <span>Name</span>
              <span>Email</span>
              <span>Message</span>
            </div>
            {[
              ['Sample Visitor', 'visitor@example.com', 'Do you deliver?'],
              ['Another Visitor', 'hello@example.com', 'Table for 4, please']
            ].map((row) => (
              <div key={row[1]} className="grid grid-cols-3 gap-2 border-t border-gray-100 px-2.5 py-1.5 text-gray-700">
                {row.map((cell) => (
                  <span key={cell} className="truncate">
                    {cell}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="inline-block rounded-md border border-gray-300 bg-white px-3 py-1.5 font-semibold text-gray-700">Download CSV</div>
        </div>
      );

    case 'confirmation-email':
      return (
        <div className="overflow-hidden rounded-md border border-gray-300 bg-white text-xs">
          <div className="border-b border-gray-200 px-3 py-1.5 text-gray-500">To: visitor@example.com</div>
          <div className="border-b border-gray-200 px-3 py-1.5 font-semibold text-gray-800">Subject: Thanks for contacting Sample Cafe</div>
          <div className="px-3 py-2 text-gray-700">Hi! We got your message and we will reply soon.</div>
        </div>
      );

    case 'live-editing':
      return (
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2 text-gray-600">
            {[
              ['A', 'bg-pink-500'],
              ['R', 'bg-emerald-500'],
              ['S', 'bg-indigo-500']
            ].map(([letter, color]) => (
              <span key={letter} className={`flex h-6 w-6 items-center justify-center rounded-full font-bold text-white ${color}`}>
                {letter}
              </span>
            ))}
            <span>3 people editing</span>
          </div>
          <div className="relative h-20 overflow-hidden rounded-md border border-gray-300 bg-white">
            <div className="absolute left-3 top-3 h-3 w-1/2 rounded bg-gray-200" />
            <div className="absolute left-3 top-9 h-3 w-2/3 rounded bg-gray-100" />
            <div className="absolute left-3 top-14 h-3 w-1/3 rounded bg-gray-200" />
            <span className="absolute left-[55%] top-5 rounded bg-pink-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">Ayesha</span>
            <span className="absolute left-[30%] top-12 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">Rafi</span>
          </div>
        </div>
      );

    case 'chat':
      return (
        <div className="space-y-1.5 text-xs">
          <div className="max-w-[80%] rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700">Can you change the banner photo?</div>
          <div className="ml-auto max-w-[80%] rounded-lg bg-blue-600 px-2.5 py-1.5 text-white">Done, please check the home page.</div>
          <div className="max-w-[80%] rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700">Looks good. Publishing tonight!</div>
          <div className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-gray-400">Type a message...</div>
        </div>
      );

    case 'notifications':
      return (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-md border border-gray-200 bg-white text-xs text-gray-700">
          <li className="px-3 py-2">You were added to <span className="font-semibold">Sample Team</span> as Editor</li>
          <li className="px-3 py-2">New message in <span className="font-semibold">Sample Cafe</span></li>
          <li className="px-3 py-2">3 new form answers on <span className="font-semibold">Sample Cafe</span></li>
        </ul>
      );

    case 'ai-helper':
      return (
        <div className="space-y-1.5 text-xs">
          <div className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-gray-700">Write a friendly heading for my cafe&apos;s home page</div>
          <div className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-2 text-gray-800">
            <span className="font-semibold">Suggestion:</span> &ldquo;Fresh coffee, warm welcome.&rdquo;
          </div>
          <div className="text-gray-400">12 of 30 requests left today</div>
        </div>
      );

    case 'reviews':
      return (
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="tracking-widest text-amber-500">&#9733;&#9733;&#9733;&#9733;&#9734;</span>
            <span className="font-semibold text-gray-800">4.2</span>
            <span className="text-gray-500">(18 reviews)</span>
          </div>
          <div className="rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700">
            &ldquo;Clean layout and easy to edit.&rdquo; <span className="text-gray-400">Sample Reviewer</span>
          </div>
        </div>
      );

    case 'paid-templates':
      return (
        <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs">
          <div>
            <div className="font-semibold text-gray-800">Premium Portfolio</div>
            <div className="text-gray-500">100 BDT, test payment only</div>
          </div>
          <div className="shrink-0 rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white">Buy (test mode)</div>
        </div>
      );

    case 'pdf-tools':
      return (
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {['Merge', 'Split', 'Images to PDF'].map((label) => (
            <div key={label} className="rounded-md border border-gray-200 bg-white px-2 py-3 font-semibold text-gray-700">
              {label}
            </div>
          ))}
        </div>
      );

    case 'delete-account':
      return (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <div className="font-semibold">Delete your account?</div>
          <div className="mt-0.5">This removes your profile and your projects. If you host a team, hand it over first.</div>
          <div className="mt-2 inline-block rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white">Delete my account</div>
        </div>
      );

    default:
      return null;
  }
};
