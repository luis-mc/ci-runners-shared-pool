// LOOK348: the two pictures that are pages of Pool of their own.
import { describe, expect, it } from 'vitest';
import { runsPictureOf } from './views';

describe('runsPictureOf', () => {
  it('Radar draws the radar picture and Pool map the map', () => {
    expect(runsPictureOf('radar')).toMatchObject({ id: 'radar', inner: 'visual' });
    expect(runsPictureOf('map')).toMatchObject({ id: 'map', inner: 'map' });
    expect(runsPictureOf('radar').visual.name).toBe('Radar');
    expect(runsPictureOf('map').visual.name).toBe('Pool map');
  });
});
