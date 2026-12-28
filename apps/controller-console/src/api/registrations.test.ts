import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '@crsp/contract';
import { removeRegistration } from './registrations';

const answer = (status: number, body: unknown) => {
  const ok = status >= 200 && status < 300;
  return Promise.resolve({
    response: { ok, status } as Response,
    ...(ok ? { data: body } : { error: body }),
  });
};

const clientOf = (post: ReturnType<typeof vi.fn>) =>
  ({ POST: post }) as unknown as ApiClient;

describe('removeRegistration (CRSP837)', () => {
  it('posts the yes with the id', async () => {
    const post = vi.fn(() => answer(200, { id: 'reg-5' }));
    await removeRegistration(clientOf(post), 'reg-5');
    expect(post).toHaveBeenCalledWith(
      '/api/v1/runner-registrations/{registrationId}/remove',
      {
        params: { path: { registrationId: 'reg-5' }, query: { confirm: true } },
      },
    );
  });

  it('treats not_found as done', async () => {
    const post = vi.fn(() =>
      answer(404, { error: { code: 'not_found', message: 'gone' } }),
    );
    await expect(removeRegistration(clientOf(post), 'reg-5')).resolves.toBeUndefined();
  });

  it('passes any other refusal on', async () => {
    const post = vi.fn(() =>
      answer(409, { error: { code: 'conflict', message: 'has a job' } }),
    );
    await expect(removeRegistration(clientOf(post), 'reg-5')).rejects.toMatchObject({
      code: 'conflict',
    });
  });
});
