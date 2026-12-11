import type { View } from '../types';
import { h } from '../utils/dom';
import { pageHeader } from './shared';

function block(title: string, ...items: string[]): HTMLElement {
  return h('section', { class: 'card prose-card' }, h('h2', { text: title }), h('ul', { class: 'list' }, ...items.map((item) => h('li', { text: item }))));
}

const privacy: View = {
  title: 'Privacy & security',
  mount(container) {
    container.append(
      h(
        'div',
        { class: 'container section prose' },
        pageHeader('Privacy & security', 'How Anykit handles your files', 'Short version: your files stay on your device. Here is exactly what that means — and where the limits are.'),
        h(
          'div',
          { class: 'grid grid--2' },
          block(
            'Files are processed locally',
            'Every PDF and image is opened and processed by your own browser, on your own device.',
            'Files are never uploaded to Anykit servers or to anyone else.',
            'No third-party processing services or external APIs are used.',
            'The PDF engine (PDF.js, pdf-lib) and its fonts and decoders are served by Anykit itself, not by a CDN.',
          ),
          block(
            'Nothing is stored',
            'There is no database.',
            'There is no server-side file storage, not even temporary.',
            'There are no user accounts, no analytics, no tracking scripts and no session recording.',
            'Only your colour theme choice is saved (in localStorage). It contains no file data.',
          ),
          block(
            'Where your data lives while you work',
            'File contents exist temporarily in your browser memory (RAM) while a tool is open.',
            'Previews use temporary in-browser links (object URLs) that are released when you leave a tool.',
            'Navigating to another page clears the tool\'s files, previews and results.',
            'Close the tab to end the processing session completely.',
          ),
          block(
            'Honest limits',
            'Anykit cannot guarantee that memory is securely erased: browsers decide when released memory is actually reclaimed.',
            'Downloaded results are saved by your browser to your device. They are then managed by you, your browser and your operating system (for example your downloads folder or sync services).',
            'Browser extensions you have installed can, in general, read pages you visit. Use a trusted browser profile for sensitive documents.',
            'Very large files may exceed your browser\'s memory limits.',
          ),
        ),
        h(
          'section',
          { class: 'card card--secondary prose-card' },
          h('h2', { text: 'Verify it yourself' }),
          h(
            'ol',
            { class: 'list' },
            h('li', { text: 'Open your browser\'s developer tools (F12, or Cmd+Option+I on macOS) and select the Network tab.' }),
            h('li', { text: 'Use any tool with a real file.' }),
            h('li', { text: 'You will see only requests for Anykit\'s own app files (scripts, styles, fonts, decoders) — never your file, and nothing to other websites.' }),
            h('li', { text: 'You can even load Anykit, disconnect from the internet, and keep using the tools you have opened.' }),
          ),
        ),
        h(
          'section',
          { class: 'card prose-card' },
          h('h2', { text: 'Security measures' }),
          h(
            'ul',
            { class: 'list' },
            h('li', { text: 'A strict Content Security Policy only allows Anykit\'s own scripts and blocks connections to other sites.' }),
            h('li', { text: 'Files are checked by their real content signature, not just their extension, and size limits are enforced.' }),
            h('li', { text: 'File names and contents are never rendered as HTML and never written to logs.' }),
            h('li', { text: 'Sign PDF creates a visual electronic signature. It is not a certificate-based cryptographic digital signature and does not verify identity.' }),
          ),
          h('p', {
            text: 'Anykit is designed following privacy-by-design and security principles aligned with ISO/IEC 27001:2022 (confidentiality, integrity, availability, data minimisation). Anykit itself is not ISO/IEC 27001 certified; certification applies to an organisation\'s management system, not to a web app.',
          }),
        ),
      ),
    );
  },
};

export default privacy;
