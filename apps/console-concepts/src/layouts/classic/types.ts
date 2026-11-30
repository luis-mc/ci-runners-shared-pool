import type { ReactElement } from 'react';
import type { LayoutProps } from '../../screens.ts';

/** What a screen body receives: the layout's props and the two widths the frame knows. */
export type BodyProps = LayoutProps & { phone: boolean; wide: boolean };
export type Body = (p: BodyProps) => ReactElement;
