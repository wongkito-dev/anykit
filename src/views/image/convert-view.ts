import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { alertBox } from '../../components/Notification';
import { h } from '../../utils/dom';
import { FORMAT_INFO, type OutputFormat } from '../../tools/image/encode';
import { convertImage, isSameFormat, type ConvertSettings } from '../../tools/image/convert';
import { radioGroup } from '../shared';
import { createImageBatch } from './batch';
import { backgroundPicker, qualitySlider } from './controls';

const view: View = {
  title: 'Image Converter',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'Image tools',
      sectionHref: '#/image',
      title: 'Image Converter',
      description: 'Convert images between PNG, JPG and WebP. Dimensions are always kept exactly the same.',
    });
    container.append(shell.root);

    const settings: ConvertSettings = { target: 'image/webp', quality: 92, background: '#ffffff' };

    const targetGroup = radioGroup<OutputFormat>(
      'Convert to',
      [
        { value: 'image/jpeg', label: 'JPG', description: 'Photos, best compatibility. No transparency.' },
        { value: 'image/png', label: 'PNG', description: 'Lossless, keeps transparency. Larger files.' },
        { value: 'image/webp', label: 'WebP', description: 'Small files, keeps transparency.' },
      ],
      settings.target,
      (value) => {
        settings.target = value;
        update();
      },
    );
    const extension = h('p', { class: 'chip chip--secondary', attrs: { 'aria-live': 'polite' } });
    const slider = qualitySlider('Quality (%)', settings.quality, (value) => {
      settings.quality = value;
      update();
    });
    const background = backgroundPicker(settings.background, (value) => {
      settings.background = value;
      update();
    });
    const notes = h('div', { class: 'stack' });

    const settingsPanel = panel('Settings', targetGroup.el, extension, slider.el, background.el, notes);

    const batch = createImageBatch({
      scope,
      container: shell.body,
      settings: settingsPanel,
      suffix: '',
      zipName: 'anykit-converted-images.zip',
      process: async (item) => ({ ...(await convertImage(item.image, settings)), extension: FORMAT_INFO[settings.target].extension }),
      onItemsChanged: () => refresh(),
    });

    function refresh() {
      const info = FORMAT_INFO[settings.target];
      const items = batch.items();
      extension.textContent = `Output file extension: .${info.extension}`;
      slider.el.hidden = !info.lossy;
      const losingAlpha = !info.alpha && items.some((item) => item.image.hasAlpha);
      background.el.hidden = !losingAlpha;

      const messages: HTMLElement[] = [];
      if (losingAlpha) {
        messages.push(alertBox('warning', 'Some images have transparent areas.', 'JPG does not support transparency. Transparent pixels will be filled with the background colour you choose. Choose PNG or WebP to keep transparency.'));
      }
      const same = items.filter((item) => isSameFormat(item.kind, settings.target)).length;
      if (same > 0) {
        messages.push(alertBox('info', `${same} image(s) are already ${info.label}.`, 'They will be re-encoded with the selected settings.'));
      }
      notes.replaceChildren(...messages);
    }

    function update() {
      refresh();
      batch.schedule();
    }

    refresh();
  },
};

export default view;
