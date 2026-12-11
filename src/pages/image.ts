import type { View } from '../types';
import { toolsIn } from '../tool-registry';
import { h } from '../utils/dom';
import { pageHeader, toolGrid } from './shared';

const imagePage: View = {
  title: 'Image tools',
  mount(container) {
    container.append(
      h(
        'div',
        { class: 'container section' },
        pageHeader('Image tools', 'Lighter images, any format', 'Compress and convert JPG, PNG and WebP images using your browser\'s own image engine. Batch processing included.'),
        toolGrid(toolsIn('image')),
        h(
          'p',
          { class: 'note' },
          'Re-encoding an image also removes its embedded metadata (such as camera details and GPS location), which is good for privacy.',
        ),
      ),
    );
  },
};

export default imagePage;
