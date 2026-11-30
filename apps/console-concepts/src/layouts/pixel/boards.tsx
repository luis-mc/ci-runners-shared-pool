// Run and runner screens of the Pixel layout (design/pixel.md, section 3.9): the shared Step board, framed.
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { graphAt, indexGraph } from '../../graph.ts';
import type { RunnerNode } from '../../graphTypes.ts';
import { StepBoard } from '../../parts/index.ts';
import type { LayoutProps } from '../../screens.ts';
import { defaultRun, defaultRunner, jobViews, stepModel } from '../../steps.ts';
import { Bot, Frame, Panel, PixelText, Sprite } from './kit.tsx';
import { runnerLook } from './kit.tsx';

export function RunScreen(p: LayoutProps) {
  const { data, ui } = p;
  const [q] = useSearchParams();
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const key = q.get('run');
  const run = key
    ? model.runBy.get(key)
    : defaultRun(model, jobViews(data.graph, data, ui, graphAt(data.graph, 0), 0));
  return (
    <>
      <header className="px-boardhead">
        <h1 className="px-title">
          <PixelText
            text={`${data.pages.run.title} ${run ? ui.steps.runTag(run.number) : ''}`}
            scale={4}
          />
        </h1>
        {run ? (
          <p className="px-muted">
            {run.repo} · {run.workflow} · {run.branch}
          </p>
        ) : null}
      </header>
      <div className="px-dither" aria-hidden="true" />
      <Frame>
        <StepBoard
          env={p}
          scope="run"
          subject={run?.key ?? key ?? undefined}
          id="px-board-run"
        />
      </Frame>
    </>
  );
}

export function RunnerScreen(p: LayoutProps) {
  const { data, ui, href } = p;
  const [q] = useSearchParams();
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const idx = useMemo(() => indexGraph(data.graph), [data]);
  const asked = q.get('runner');
  const node =
    (asked ? (idx.byId.get(asked) as RunnerNode | undefined) : undefined) ??
    defaultRunner(model, data.graph);
  const machineId = node?.parent ?? 'm-linux-1';
  const machineName = idx.byId.get(machineId)?.name ?? '';
  const look = node ? runnerLook(node.state) : undefined;
  const g = ui.graph;
  return (
    <>
      <header className="px-machinehead">
        <Bot pose={look?.pose ?? 'idle'} size={64} />
        <div>
          <h1 className="px-title">
            <PixelText text={node?.name ?? data.pages.runner.title} scale={3} />
          </h1>
          {node ? (
            <p>
              <span data-role={look?.role}>
                <span aria-hidden="true">{look?.glyph} </span>
                {g.runnerState[node.state]}
              </span>
              {' · '}
              <Link to={href('machine')}>{machineName}</Link>
            </p>
          ) : null}
          {node ? (
            <ul className="px-labels" aria-label={g.facts.labels}>
              {node.labels.map((l) => (
                <li key={l} className="px-tag">
                  <Sprite name="tag" size={16} />
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>
      <Frame>
        <StepBoard env={p} scope="runner" subject={node?.id} id="px-board-runner" />
      </Frame>
      <Panel id="px-machine-board" title={machineName}>
        <StepBoard
          env={p}
          scope="machine"
          subject={machineId}
          headingLevel={3}
          id="px-board-machine"
        />
      </Panel>
    </>
  );
}
