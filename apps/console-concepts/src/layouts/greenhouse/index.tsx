// Greenhouse layout: the coding agent fills this folder (LOOK79).
// Placeholder: the classic baseline. Its coding agent replaces this whole folder (index.tsx, theme.ts, its CSS).
import { Baseline } from '../../baseline/Baseline.tsx';
import type { LayoutProps } from '../../screens.ts';

export default function Layout(props: LayoutProps) {
  return <Baseline {...props} />;
}
