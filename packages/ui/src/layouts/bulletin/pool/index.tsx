// CRSP511: the Bulletin Pool, Machines and Machine bodies, in the approved prototype's arrangement. The Pool is a stub
// until its port lands: the console's own page.
import type { PoolTemplateProps } from '../../registry';

export { BulletinMachine } from './BulletinMachine';
export { BulletinMachines } from './BulletinMachines';

export function BulletinPool({ children }: PoolTemplateProps) {
  return <>{children}</>;
}
