import type { View } from '../types';
import { toolsIn } from '../tool-registry';
import { h } from '../utils/dom';
import { pageHeader, toolGrid } from './shared';

const pdfPage: View = {
  title: 'PDF tools',
  mount(container) {
    container.append(
      h(
        'div',
        { class: 'container section' },
        pageHeader('PDF tools', 'Work with PDFs, privately', 'Compress, merge, split and sign PDF documents directly in your browser. Your documents are never uploaded.'),
        toolGrid(toolsIn('pdf')),
        h(
          'p',
          { class: 'note' },
          'Password-protected PDFs must be unlocked in your PDF app first. Sign PDF adds a visual signature; it is not a certificate-based digital signature.',
        ),
      ),
    );
  },
};

export default pdfPage;
