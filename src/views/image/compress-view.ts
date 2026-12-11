import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { alertBox } from '../../components/Notification';
import { h, uid } from '../../utils/dom';
import { FORMAT_INFO, type OutputFormat } from '../../tools/image/encode';
import { compressImage, resolveFormat, type CompressSettings, type CompressionLevel } from '../../tools/image/compress';
import { field, radioGroup } from '../shared';
import { createImageBatch, type BatchItem } from './batch';
import { backgroundPicker, qualitySlider } from './controls';

const view: View = {
  title: 'Compress Image',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'Image tools',
      sectionHref: '#/image',
      title: 'Compress Image',
      description: 'Make JPG, PNG and WebP images smaller. Adjust quality, format and size, and compare the result before downloading.',
    });
    container.append(shell.root);

    const settings: CompressSettings = { level: 'balanced', customQuality: 70, format: 'original', background: '#ffffff', scalePercent: 100 };

    const levelGroup = radioGroup<CompressionLevel>(
      'Compression level',
      [
        { value: 'low', label: 'Low compression', description: 'Best quality (90%)' },
        { value: 'balanced', label: 'Balanced', description: 'Good quality (75%)' },
        { value: 'high', label: 'High compression', description: 'Smallest file (50%)' },
        { value: 'custom', label: 'Custom', description: 'Choose the quality' },
      ],
      'balanced',
      (value) => {
        settings.level = value;
        update();
      },
    );
    const slider = qualitySlider('Custom quality (%)', settings.customQuality, (value) => {
      settings.customQuality = value;
      update();
    });

    const formatId = uid('format');
    const formatSelect = h(
      'select',
      { class: 'select', attrs: { id: formatId } },
      h('option', { attrs: { value: 'original' }, text: 'Same as original' }),
      h('option', { attrs: { value: 'image/webp' }, text: 'WebP — usually smallest, keeps transparency' }),
      h('option', { attrs: { value: 'image/jpeg' }, text: 'JPG — widely compatible, no transparency' }),
      h('option', { attrs: { value: 'image/png' }, text: 'PNG — lossless (quality setting not used)' }),
    );
    formatSelect.addEventListener('change', () => {
      settings.format = formatSelect.value as OutputFormat | 'original';
      update();
    });

    const scaleId = uid('scale');
    const scaleSelect = h(
      'select',
      { class: 'select', attrs: { id: scaleId } },
      ...[100, 90, 75, 50, 25].map((value) => h('option', { attrs: { value }, text: value === 100 ? 'Keep original size (100%)' : `${value}% of the original width and height` })),
    );
    scaleSelect.addEventListener('change', () => {
      settings.scalePercent = Number(scaleSelect.value);
      update();
    });

    const background = backgroundPicker(settings.background, (value) => {
      settings.background = value;
      update();
    });
    const notes = h('div', { class: 'stack' });

    const settingsPanel = panel(
      'Settings',
      alertBox('info', 'Compression is lossy for JPG and WebP.', 'Lower quality means smaller files but may add visible artefacts. Always compare the preview. Your originals are never changed.'),
      levelGroup.el,
      slider.el,
      h('div', { class: 'grid grid--2' }, field('Output format', formatSelect), field('Dimensions', scaleSelect, 'Resizing only happens if you choose it here.')),
      background.el,
      notes,
    );

    const batch = createImageBatch({
      scope,
      container: shell.body,
      settings: settingsPanel,
      suffix: '-compressed',
      zipName: 'anykit-compressed-images.zip',
      process: async (item: BatchItem) => {
        const result = await compressImage(item.image, item.kind, settings);
        return { ...result, extension: FORMAT_INFO[result.format].extension };
      },
      onItemsChanged: () => refreshNotes(),
    });

    function refreshNotes() {
      const items = batch.items();
      const formats = items.map((item) => resolveFormat(item.kind, settings.format));
      const losslessOnly = formats.length > 0 && formats.every((format) => format === 'image/png');
      slider.el.hidden = settings.level !== 'custom';
      slider.setDisabled(losslessOnly);
      background.el.hidden = !items.some((item) => item.image.hasAlpha && resolveFormat(item.kind, settings.format) === 'image/jpeg');

      const messages: HTMLElement[] = [];
      if (formats.includes('image/png')) {
        messages.push(
          alertBox(
            'info',
            'PNG is a lossless format.',
            'The quality level does not apply to PNG output, and re-saving a PNG in the browser often does not make it smaller. For real savings choose WebP (keeps transparency) or JPG, or reduce the dimensions.',
          ),
        );
      }
      if (items.some((item) => item.image.hasAlpha && resolveFormat(item.kind, settings.format) === 'image/jpeg')) {
        messages.push(alertBox('warning', 'Transparency will be removed for JPG output.', 'Choose WebP or PNG to keep transparent areas.'));
      }
      notes.replaceChildren(...messages);
    }

    function update() {
      refreshNotes();
      batch.schedule();
    }

    refreshNotes();
  },
};

export default view;
