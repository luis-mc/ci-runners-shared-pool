// LOOK390 (D698, D708): the small page the join link opens on the machine to be added (`/add/:code`). No sign-in: the
// short code in the link is the proof. It detects the system and the CPU, offers one Download button for the right
// installer, and shows the controller's fingerprint in the same short form as the wizard, so the two can be compared.
import {
  Button,
  ChoiceChips,
  Facts,
  Message,
  Page,
  PageHeader,
  Pane,
  Stack,
  Text,
} from '@snap/ui';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { saveBlob } from '../../api/download';
import { Load } from '../common';
import { joinPageRead, type JoinPage } from './addApi';
import { JOIN_WORDS as W } from './joinWords';

type Installer = JoinPage['installers'][number];

/** The system and CPU this browser says it runs on. */
function detect(): { os: Installer['os']; arch: Installer['arch'] } {
  const ua = navigator.userAgent;
  const os = /Windows/i.test(ua) ? 'windows' : /Mac/i.test(ua) ? 'macos' : 'linux';
  const arch = /arm|aarch64/i.test(ua) || os === 'macos' ? 'arm64' : 'x64';
  return { os, arch };
}

function Offer({ page }: { page: JoinPage }) {
  const seen = detect();
  const best =
    page.installers.find((i) => i.os === seen.os && i.arch === seen.arch) ??
    page.installers.find((i) => i.os === seen.os) ??
    page.installers[0];
  const [pick, setPick] = useState(best ? `${best.os}-${best.arch}` : '');
  const [saved, setSaved] = useState(false);
  const chosen = page.installers.find((i) => `${i.os}-${i.arch}` === pick) ?? best;
  if (page.expired)
    return (
      <Message tone="problem" dismissible={false}>
        {W.pageExpired}
      </Message>
    );
  if (!chosen) return null;
  return (
    <Stack>
      <Message tone="note" dismissible={false}>
        {W.pageDetected(chosen.system)}
      </Message>
      <Pane title={W.pageWhat}>
        <Stack>
          <Facts
            items={[
              { name: 'Installer', value: chosen.file },
              { name: 'Size', value: chosen.size },
              { name: W.fingerprint, value: page.fingerprint },
            ]}
          />
          <Text>{W.pageCheck(page.fingerprint)}</Text>
          <Button
            kind="primary"
            onPress={() => {
              saveBlob(new Blob(['demo installer\n']), chosen.file);
              setSaved(true);
            }}
          >
            {W.pageDownload(chosen.file)}
          </Button>
          {saved ? (
            <Message tone="done" dismissible={false}>
              {W.pageDownloaded(chosen.file)}
            </Message>
          ) : null}
        </Stack>
      </Pane>
      <ChoiceChips
        label={W.pageOther}
        value={pick}
        onChange={setPick}
        choices={page.installers.map((i) => ({
          value: `${i.os}-${i.arch}`,
          label: i.system,
        }))}
      />
      <Text>{W.pageOtherHelp}</Text>
      <Message tone="needs-you" dismissible={false}>
        {W.pageCert}
      </Message>
    </Stack>
  );
}

export function JoinLinkPage() {
  const client = useClient();
  const { code = '' } = useParams();
  const { result, reload } = useLoad(() => joinPageRead(client, code), [code]);
  return (
    <main>
      <Page frame="compact">
        <Load result={result} what="the link" reload={reload}>
          {(page) => (
            <Stack>
              <PageHeader
                title={W.pageTitle(page.name, page.controller)}
                lead={W.pageLead}
              />
              <Offer page={page} />
            </Stack>
          )}
        </Load>
      </Page>
    </main>
  );
}
