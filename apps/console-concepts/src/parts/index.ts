// The shared parts of round three. A layout imports from here and places them; it never copies them.
//   <PoolTree env={props} />                       Pool > Overview: the demand and supply trees
//   <StepBoard env={props} scope="overview" />     the six steps; scopes run, machine, runner, overview
//   <PartsLive env={props}>...</PartsLive>         optional: put several parts on one clock
// `props` is the layout's own `LayoutProps`. Props are documented in V3-BRIEF.md under "Using the parts".
export { PoolTree, type PoolTreeProps } from './PoolTree/PoolTree.tsx';
export { StepBoard, type StepBoardProps } from './StepBoard/StepBoard.tsx';
export { PartsLive, type PartEnv } from './live.tsx';
export type { Scope as PoolTreeScope } from './PoolTree/model.ts';
export type { BoardScope } from '../steps.ts';
