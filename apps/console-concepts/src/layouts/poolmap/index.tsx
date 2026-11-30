// Starts as the plain baseline in the real shell; its layout agent replaces this file.
import { Baseline } from '../../baseline/Baseline.tsx';
import type { LayoutProps } from '../../screens.ts';

export default function Layout(props: LayoutProps) {
  return <Baseline {...props} />;
}
