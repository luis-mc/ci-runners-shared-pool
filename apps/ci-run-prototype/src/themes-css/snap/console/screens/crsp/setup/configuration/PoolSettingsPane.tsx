// CRSP767 (prototype `pool11.PoolSettingsPane`, LOOK215): the pool-wide values of Setup > Pool. LOOK416 (owner D772 to D775, D782,
// D791): the pool name is read-only with Rename in a row menu (D791); Job timeout, Queue order and the clean-up fields are gone,
// crsp decides each per job and shows its reason (D772, D775, D782). What stays is the one switch, Public repositories (a switch that
// asks first). Shared parts only (UX-2, UX-22, UX-71).
import { Message, Pane, RowMenu, SettingRow, SettingRows, Switch, Text } from '@snap/ui';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import {
  usePublicRepositories,
  usePublicSwitch,
} from '../../../repositories/publicRepositories';
import { GITHUB_PATH } from '../../common/links';
import { POOL_WORDS as W } from './words';

/** What the pool starts with (the controller's own defaults), as the right-hand side of each row says it. */
export const POOL_DEFAULTS = {
  name: 'crsp-home',
  publicRepositories: false,
} as const;

export function PoolSettingsPane() {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const owner = session.can('owner');
  const viewer = admin ? undefined : session.whyNot('admin');

  const pool = useLoad(() => unwrap(client.GET('/api/v1/pool/name')), []);
  const pub = usePublicRepositories();
  const sw = usePublicSwitch(pub.setting, pub.reload);

  const poolName = pool.result.state === 'ready' ? pool.result.data : undefined;
  const publicOn = pub.setting?.enabled;
  const renameBlocked =
    viewer ?? (poolName?.env_override ? 'Set by CRSP_POOL_NAME on the service.' : undefined);
  return (
    <Pane title="Pool" count={2}>
      <SettingRows>
        <SettingRow
          name="Pool name"
          defaultText={POOL_DEFAULTS.name}
          same
          onUseDefault={() => undefined}
          control={
            <>
              <Text>{poolName?.name ?? POOL_DEFAULTS.name}</Text>
              <RowMenu
                label="Rename"
                name="the pool"
                items={[{ value: 'rename', label: W.renameItem }]}
                disabled={Boolean(renameBlocked)}
                reason={renameBlocked}
                onPick={() => void navigate(`${GITHUB_PATH}/rename`)}
              />
            </>
          }
        />
        <SettingRow
          name="Public repositories"
          toggle
          defaultText="Off"
          same={publicOn !== true}
          locked={owner ? undefined : session.whyNot('owner')}
          onUseDefault={() => sw.ask(false)}
          control={
            <Switch
              label="Public repositories"
              on={publicOn === true}
              busy={sw.busy || publicOn === undefined}
              disabledReason={owner ? undefined : session.whyNot('owner')}
              onChange={sw.ask}
            />
          }
        />
      </SettingRows>
      <Text tone="muted">{W.automatic}</Text>
      {sw.error ? <Message tone="problem">{`Could not save. ${sw.error}`}</Message> : null}
      {sw.stopped !== undefined && sw.stopped > 0 ? (
        <Message tone="done">
          {`The pool was switched off for ${sw.stopped} public ${sw.stopped === 1 ? 'repository' : 'repositories'}. Their settings are kept.`}
        </Message>
      ) : null}
      {sw.dialog}
    </Pane>
  );
}
