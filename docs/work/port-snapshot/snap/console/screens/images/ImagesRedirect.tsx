// The old Image registry addresses (CRSP768, D346): the registry is the Images page now. `/pool/configuration/registry`
// opens the Images tab, `/budgets` the Retention tab and `/mirror` the Mirror tab, with the rest of the query kept.
import { Navigate, useSearchParams } from 'react-router-dom';
import { type ImageTab, imagesTabPath } from './imagesWords';

export function ImagesRedirect({ tab }: { tab: ImageTab }) {
  const [q] = useSearchParams();
  q.delete('tab');
  const rest = q.toString();
  const to = imagesTabPath(tab);
  return (
    <Navigate to={rest ? `${to}${to.includes('?') ? '&' : '?'}${rest}` : to} replace />
  );
}
