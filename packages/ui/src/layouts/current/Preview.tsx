// The picker thumbnail of the Terminal layout: a live sample of its default theme (component 42).
import { ThemePreview } from '../../components/ThemePreview';
import type { LayoutPreviewProps } from '../registry';
import { CURRENT_DEFAULT_THEME } from './theme';

export function Preview({ mode }: LayoutPreviewProps) {
  return (
    <ThemePreview
      theme={CURRENT_DEFAULT_THEME.themeId}
      mode={mode}
      label={`Terminal, ${mode}`}
    />
  );
}
