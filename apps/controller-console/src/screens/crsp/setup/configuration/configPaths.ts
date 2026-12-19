// LOOK428 (LOOK407, D743): the addresses of the two tabs that hang from Pool configuration besides GitHub App and Images.
// They sit in this folder so the shared paths file stays untouched while the ports run in parallel.
import { POOL_PATH } from '../../common/paths';

export const WHERE_PATH = `${POOL_PATH}/where`;
export const HOSTED_PATH = `${POOL_PATH}/hosted`;
/** LOOK473 (LOOK407): the AWS tab. It holds the form the Cloud connectors tab held (the wait before a job goes away, the targets and their caps); the old `/pool/configuration/cloud` address now opens Where jobs run. */
export const AWS_PATH = `${POOL_PATH}/aws`;
