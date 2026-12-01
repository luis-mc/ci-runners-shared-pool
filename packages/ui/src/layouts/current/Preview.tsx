// The picker thumbnail of the Terminal layout: a live sample of its default theme (component 42).
import { ThemePreview } from '../../components/ThemePreview';
import type { LayoutPreviewProps } from '../registry';
import { CURRENT_THEME_ID } from './themeId';

export function Preview({ mode }: LayoutPreviewProps) {
  return (
    <ThemePreview theme={CURRENT_THEME_ID} mode={mode} label={`Terminal, ${mode}`} />
  );
}
