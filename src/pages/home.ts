import type { View } from '../types';
import { toolsIn } from '../tool-registry';
import { h } from '../utils/dom';
import { buttonLink } from '../components/Button';
import { toolGrid } from './shared';

const STEPS = [
  ['Choose your file', 'Drop a file onto a tool or pick it from your device. It is opened by your browser, not sent anywhere.'],
  ['Processed in your browser', 'Anykit runs the work in your browser memory with JavaScript and WebAssembly on your own device.'],
  ['Download the result', 'Save the result to your device. Your original file is never changed. Close the tab to end the session.'],
] as const;

const FORMATS = [
  ['Compress PDF', 'PDF', 'PDF'],
  ['Merge PDF', 'PDF (2 or more)', 'PDF'],
  ['Split PDF', 'PDF', 'PDF or ZIP of PDFs'],
  ['Sign PDF', 'PDF + drawn or PNG/JPG signature', 'PDF'],
  ['Compress Image', 'JPG, PNG, WebP', 'JPG, PNG, WebP'],
  ['Image Converter', 'JPG, PNG, WebP', 'JPG, PNG, WebP'],
] as const;

const home: View = {
  title: 'Home',
  mount(container) {
    container.append(
      h(
        'section',
        { class: 'hero' },
        h(
          'div',
          { class: 'container hero__inner' },
          h('p', { class: 'eyebrow', text: 'Privacy-first PDF & image tools' }),
          h('h1', { class: 'hero__title', attrs: { tabindex: -1 } }, 'Your Files. ', h('mark', { text: 'Your Device.' }), ' Your Control.'),
          h('p', { class: 'hero__subtitle', text: 'Simple PDF and image tools. Process your files locally without uploading them to a server.' }),
          h('div', { class: 'hero__actions' }, buttonLink('PDF tools', '#/pdf', 'primary'), buttonLink('Image tools', '#/image', 'secondary'), buttonLink('How privacy works', '#/privacy', 'surface')),
          h(
            'ul',
            { class: 'hero__facts' },
            ...['No uploads', 'No accounts', 'No tracking', 'Works offline once loaded'].map((fact) => h('li', { class: 'chip', text: fact })),
          ),
        ),
      ),
      h(
        'section',
        { class: 'section container', attrs: { 'aria-labelledby': 'home-pdf' } },
        h('div', { class: 'section__head' }, h('h2', { attrs: { id: 'home-pdf' }, text: 'PDF tools' }), h('a', { attrs: { href: '#/pdf' }, text: 'All PDF tools →' })),
        toolGrid(toolsIn('pdf')),
      ),
      h(
        'section',
        { class: 'section container', attrs: { 'aria-labelledby': 'home-image' } },
        h('div', { class: 'section__head' }, h('h2', { attrs: { id: 'home-image' }, text: 'Image tools' }), h('a', { attrs: { href: '#/image' }, text: 'All image tools →' })),
        toolGrid(toolsIn('image')),
      ),
      h(
        'section',
        { class: 'section container', attrs: { 'aria-labelledby': 'home-privacy' } },
        h(
          'div',
          { class: 'card card--accent privacy-callout' },
          h('h2', { attrs: { id: 'home-privacy' }, text: 'Your files never leave your device' }),
          h('p', {
            text: 'Anykit is a static web app. The server only delivers the app itself. Every PDF and image is read, processed and saved by your own browser. There is no upload, no database, no server-side storage and no third-party processing service.',
          }),
          h('p', { text: 'You can check this yourself: open your browser\'s developer tools, watch the Network tab and use any tool. No file is ever sent.' }),
          buttonLink('Read the privacy details', '#/privacy', 'surface'),
        ),
      ),
      h(
        'section',
        { class: 'section container', attrs: { 'aria-labelledby': 'home-how' } },
        h('h2', { attrs: { id: 'home-how' }, text: 'How it works' }),
        h(
          'ol',
          { class: 'grid steps' },
          ...STEPS.map(([title, text], index) =>
            h('li', { class: 'card step' }, h('span', { class: 'step__number', attrs: { 'aria-hidden': 'true' }, text: String(index + 1) }), h('h3', { text: title }), h('p', { text })),
          ),
        ),
      ),
      h(
        'section',
        { class: 'section container', attrs: { 'aria-labelledby': 'home-formats' } },
        h('h2', { attrs: { id: 'home-formats' }, text: 'Supported formats' }),
        h(
          'div',
          { class: 'table-wrap card' },
          h(
            'table',
            { class: 'table' },
            h('thead', {}, h('tr', {}, h('th', { attrs: { scope: 'col' }, text: 'Tool' }), h('th', { attrs: { scope: 'col' }, text: 'Input' }), h('th', { attrs: { scope: 'col' }, text: 'Output' }))),
            h('tbody', {}, ...FORMATS.map(([tool, input, output]) => h('tr', {}, h('th', { attrs: { scope: 'row' }, text: tool }), h('td', { text: input }), h('td', { text: output })))),
          ),
        ),
      ),
    );
  },
};

export default home;
