// Job sizes of one repository (scheduling R5.80 to R5.88): how big crsp thinks each job is and where the size came from,
// read only (LOOK411, D762); the rare override is a row menu. The cost table the guesses use is a link.
// Design system CORE-1 to CORE-7, UX-25, UX-26, UX-27, UX-37, UX-72; one pane, shared parts only.
import {
  Empty,
  Message,
  Pane,
  RowMenu,
  Stack,
  Table,
  Text,
  TextLink,
  type Column,
} from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { SIZES_PATH } from '../crsp/common/paths';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';

type Row = Schemas['JobSizeRow'];
type Size = Schemas['JobSizeClass'];

export const SIZE_WORDS: Record<Size, string> = {
  light: 'Light',
  normal: 'Normal',
  heavy: 'Heavy',
};
export const SOURCE_WORDS: Record<Row['source'], string> = {
  override: 'Override',
  measured: 'Measured',
  scan: 'Scan',
  default: 'Default',
};

export const sizeWord = (c: string): string =>
  c ? (SIZE_WORDS[c as Size] ?? c) : 'None';

export function sourceWords(r: Row): string {
  const base = SOURCE_WORDS[r.source];
  return r.confidence === 'low' && r.source === 'scan' ? `${base}, low confidence` : base;
}

export function JobSizesPane({ fullName }: { fullName: string }) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/job-sizes', { params: { query: { repository: fullName } } }),
      ),
    [fullName],
  );
  const save = useCommand(async (job: string, value: string) => {
    if (value === '')
      await unwrap(
        client.DELETE('/api/v1/job-sizes', {
          params: { query: { repository: fullName, pattern: job } },
        }),
      );
    else
      await unwrap(
        client.PUT('/api/v1/job-sizes', {
          body: { repository: fullName, pattern: job, class: value as Size },
        }),
      );
    reload();
  });

  // LOOK411 (D762): read only. Each job shows its size and why; an override is rare and goes through the row menu.
  const columns: Column<Row>[] = [
    { id: 'job', header: W.jobColumn, cell: (r) => r.job, sort: (r) => r.job, kind: 'grow' },
    {
      id: 'size',
      header: W.sizeColumn,
      kind: 'grow',
      grow: 3,
      cell: (r) => sourceLine(r),
      sort: (r) => r.class,
    },
    ...(admin
      ? [
          {
            id: 'change',
            header: W.sizeChange,
            kind: 'fit' as const,
            cell: (r: Row) => (
              <RowMenu
                label={W.sizeChange}
                name={r.job}
                busy={save.busy}
                items={[
                  { value: '', label: W.sizeAuto, current: r.override_console === '' },
                  ...(['light', 'normal', 'heavy'] as const).map((v) => ({
                    value: v,
                    label: SIZE_WORDS[v],
                    current: r.override_console === v,
                  })),
                ]}
                onPick={(v) => void save.run(r.job, v)}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <Load result={result} what="the job sizes" reload={reload}>
      {(l) => (
        <Pane title={W.sizesTitle} count={l.items.length}>
          <Stack>
            <Text>{W.sizesLead}</Text>
            {l.file_error ? (
              <Message tone="needs-you">
                {`.crsp.yml could not be read: ${l.file_error}. Sizes from the file are left out until it can be read.`}
              </Message>
            ) : null}
            {!admin ? <Message tone="note">{session.whyNot('admin')}</Message> : null}
            {save.error ? (
              <Message tone="problem">{`Could not save the size. ${save.error}`}</Message>
            ) : null}
            {l.items.length === 0 ? (
              <Empty title="No jobs are known for this repository yet. They show here after crsp has read its workflows." />
            ) : (
              <Table
                caption="Job sizes"
                columns={columns}
                rows={l.items}
                rowKey={(r) => r.job}
              />
            )}
            <Text tone="muted">
              {W.costLead} <TextLink to={`${SIZES_PATH}#cost-table`}>{W.costLink}</TextLink>
            </Text>
          </Stack>
        </Pane>
      )}
    </Load>
  );
}

/** The quiet line under a size: what the size is and where it came from, in one sentence. */
function sourceLine(r: Row): string {
  const source =
    r.source === 'override'
      ? W.sourceOverride
      : r.source === 'measured'
        ? W.sourceMeasured
        : r.source === 'scan'
          ? r.confidence === 'low'
            ? W.sourceScanLow
            : W.sourceScan
          : W.sourceDefault;
  const file = r.override_file ? ` · ${W.alsoInFile(sizeWord(r.override_file))}` : '';
  const note = r.reset_note ? ` · ${r.reset_note}` : '';
  return `${W.sizeNow(sizeWord(r.class), r.weight.cpu, r.weight.memory, source)}${file}${note}`;
}
