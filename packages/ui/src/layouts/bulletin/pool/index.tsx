// CRSP511: the Bulletin Pool, Machines and Machine bodies, in the approved prototype's arrangement. Stubs until their
// port lands: the console's own pages.
import type {
  MachineTemplateProps,
  MachinesTemplateProps,
  PoolTemplateProps,
} from '../../registry';

export function BulletinPool({ children }: PoolTemplateProps) {
  return <>{children}</>;
}
export function BulletinMachines({ children }: MachinesTemplateProps) {
  return <>{children}</>;
}
export function BulletinMachine({ children }: MachineTemplateProps) {
  return <>{children}</>;
}
