import type { View } from '../types';
import { h } from '../utils/dom';
import { buttonLink } from '../components/Button';

const notFound: View = {
  title: 'Page not found',
  mount(container) {
    container.append(
      h(
        'div',
        { class: 'container section' },
        h('h1', { attrs: { tabindex: -1 }, text: 'Page not found' }),
        h('p', { text: 'This page does not exist.' }),
        buttonLink('Go to the home page', '#/'),
      ),
    );
  },
};

export default notFound;
