import { h, uid } from '../../utils/dom';

/** Labelled range slider that shows its current value. */
export function qualitySlider(label: string, initial: number, onInput: (value: number) => void) {
  const id = uid('quality');
  const output = h('output', { class: 'range-value', attrs: { for: id }, text: String(initial) });
  const input = h('input', { class: 'range', attrs: { id, type: 'range', min: 1, max: 100, step: 1, value: initial } });
  input.addEventListener('input', () => {
    output.textContent = input.value;
    onInput(Number(input.value));
  });
  const el = h('div', { class: 'field' }, h('div', { class: 'field__row' }, h('label', { class: 'field__label', attrs: { for: id }, text: label }), output), input);
  return {
    el,
    setDisabled(disabled: boolean) {
      input.disabled = disabled;
      el.classList.toggle('is-disabled', disabled);
    },
  };
}

/** Colour picker used to fill transparent areas when saving as JPG. */
export function backgroundPicker(initial: string, onInput: (value: string) => void) {
  const id = uid('bg');
  const input = h('input', { class: 'color-input', attrs: { id, type: 'color', value: initial } });
  input.addEventListener('input', () => onInput(input.value));
  const el = h(
    'div',
    { class: 'field' },
    h('label', { class: 'field__label', attrs: { for: id }, text: 'Background for transparent areas' }),
    h('div', { class: 'field__row field__row--start' }, input, h('span', { class: 'field__hint', text: 'JPG cannot store transparency, so transparent pixels are filled with this colour.' })),
  );
  return { el };
}
