import { h, type Child } from '../utils/dom';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'surface' | 'danger';

export interface ButtonOptions {
  variant?: ButtonVariant;
  small?: boolean;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Accessible name when the visible label is not descriptive enough. */
  ariaLabel?: string;
  onClick?: (event: MouseEvent) => void;
}

export function button(label: Child, options: ButtonOptions = {}): HTMLButtonElement {
  const classes = ['button', `button--${options.variant ?? 'primary'}`];
  if (options.small) classes.push('button--small');
  return h(
    'button',
    {
      class: classes.join(' '),
      attrs: { type: options.type ?? 'button', disabled: options.disabled, 'aria-label': options.ariaLabel },
      on: options.onClick ? { click: options.onClick } : {},
    },
    label,
  );
}

/** A link styled like a button (for navigation). */
export function buttonLink(label: string, href: string, variant: ButtonVariant = 'primary'): HTMLAnchorElement {
  return h('a', { class: `button button--${variant}`, attrs: { href }, text: label });
}
