import { getExportExtension } from './formatters';

export const DEFAULT_FILENAME_TEMPLATE = '{name}_{model}_{scale}x.{ext}';

export interface FilenameTemplateTokens {
  originalName: string;
  modelName: string;
  scaleFactor: number;
  mimeType: string;
  width?: number;
  height?: number;
  date?: Date;
}

export const FILENAME_TEMPLATE_TOKENS = [
  '{name}',
  '{model}',
  '{scale}',
  '{width}',
  '{height}',
  '{date}',
  '{ext}',
] as const;

function sanitizeSlug(input: string, fallback: string): string {
  const cleaned = input
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function formatFilenameFromTemplate(
  template: string | undefined,
  tokens: FilenameTemplateTokens
): string {
  const ext = getExportExtension(tokens.mimeType);
  const dotIdx = tokens.originalName.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? tokens.originalName.slice(0, dotIdx) : tokens.originalName;
  const safeName = sanitizeSlug(rawBase, 'image');
  const safeModel = sanitizeSlug(tokens.modelName.toLowerCase().slice(0, 28), 'model');
  const d = tokens.date ?? new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;

  const rawTemplate = template?.trim() || DEFAULT_FILENAME_TEMPLATE;
  let rendered = rawTemplate
    .replace(/\{name\}/gi, safeName)
    .replace(/\{model\}/gi, safeModel)
    .replace(/\{scale\}/gi, String(tokens.scaleFactor))
    .replace(/\{width\}/gi, tokens.width ? String(Math.round(tokens.width)) : '0')
    .replace(/\{height\}/gi, tokens.height ? String(Math.round(tokens.height)) : '0')
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{ext\}/gi, ext);

  // Strip dangerous filesystem characters and ensure valid extension
  rendered = rendered.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').replace(/\.+/g, '.').trim();
  rendered = rendered.replace(/^[.-]+|[.-]+$/g, '');
  if (!rendered) rendered = `${safeName}_${tokens.scaleFactor}x`;

  const expectedSuffix = `.${ext}`;
  if (!rendered.toLowerCase().endsWith(expectedSuffix)) {
    rendered = `${rendered}.${ext}`;
  }
  return rendered;
}
