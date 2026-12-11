import type { View } from './types';

export type ToolSection = 'pdf' | 'image';

export interface ToolInfo {
  id: string;
  section: ToolSection;
  /** Route path without the leading "#", e.g. "/pdf/merge". */
  path: string;
  title: string;
  summary: string;
  formats: string;
  /** Tool UIs (and their libraries) are loaded only when opened. */
  load: () => Promise<View>;
}

export const TOOLS: readonly ToolInfo[] = [
  {
    id: 'pdf-compress',
    section: 'pdf',
    path: '/pdf/compress',
    title: 'Compress PDF',
    summary: 'Reduce PDF file size with a lossless optimisation or an optional, clearly-labelled image-based mode.',
    formats: 'PDF',
    load: () => import('./views/pdf/compress-view').then((m) => m.default),
  },
  {
    id: 'pdf-merge',
    section: 'pdf',
    path: '/pdf/merge',
    title: 'Merge PDF',
    summary: 'Combine several PDFs into one document, in the order you choose.',
    formats: 'PDF',
    load: () => import('./views/pdf/merge-view').then((m) => m.default),
  },
  {
    id: 'pdf-split',
    section: 'pdf',
    path: '/pdf/split',
    title: 'Split PDF',
    summary: 'Extract chosen pages or ranges, or save every page as its own PDF.',
    formats: 'PDF',
    load: () => import('./views/pdf/split-view').then((m) => m.default),
  },
  {
    id: 'pdf-sign',
    section: 'pdf',
    path: '/pdf/sign',
    title: 'Sign PDF',
    summary: 'Draw or upload a signature, place and resize it on any page, then save.',
    formats: 'PDF',
    load: () => import('./views/pdf/sign-view').then((m) => m.default),
  },
  {
    id: 'image-compress',
    section: 'image',
    path: '/image/compress',
    title: 'Compress Image',
    summary: 'Shrink JPG, PNG and WebP images with quality presets or a custom slider. Batch supported.',
    formats: 'JPG, PNG, WebP',
    load: () => import('./views/image/compress-view').then((m) => m.default),
  },
  {
    id: 'image-convert',
    section: 'image',
    path: '/image/convert',
    title: 'Image Converter',
    summary: 'Convert between PNG, JPG and WebP while keeping the exact dimensions. Batch supported.',
    formats: 'JPG, PNG, WebP',
    load: () => import('./views/image/convert-view').then((m) => m.default),
  },
];

export function toolsIn(section: ToolSection): ToolInfo[] {
  return TOOLS.filter((tool) => tool.section === section);
}
