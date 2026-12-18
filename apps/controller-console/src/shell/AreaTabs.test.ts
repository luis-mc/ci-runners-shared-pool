// LOOK449: a run or job page keeps lit the page of the area the person came from; Timeline when there is none.
import { beforeEach, describe, expect, it } from 'vitest';
import { AREAS } from './Shell';
import { areasWithPages } from './areaPages';
import { litPage } from './AreaTabs';
import { forgetCameFrom } from './cameFrom';

const pool = () => areasWithPages(AREAS).find((a) => a.label === 'Pool')!;

describe('the lit tab of a run page', () => {
  beforeEach(forgetCameFrom);
  it('is Timeline when the person did not come from a page of the area', () => {
    expect(litPage('/runs/5', pool())).toBe('/pool/timeline');
    expect(litPage('/runs/5/jobs/9', pool())).toBe('/pool/timeline');
  });
  it('is the page the person came from: Board, History, Repositories', () => {
    for (const from of ['/pool/board', '/pool/history', '/repositories']) {
      expect(litPage(from, pool())).toBe(from);
      expect(litPage('/runs/5', pool())).toBe(from);
      expect(litPage('/runs/5/jobs/9', pool())).toBe(from);
    }
  });
  it('goes back to Timeline once Timeline itself is open', () => {
    litPage('/pool/board', pool());
    expect(litPage('/pool/timeline', pool())).toBe('/pool/timeline');
    expect(litPage('/runs/5', pool())).toBe('/pool/timeline');
  });
});
