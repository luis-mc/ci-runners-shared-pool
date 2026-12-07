import { describe, expect, it } from 'vitest';
import {
  checkName,
  cleanRunnerName,
  defaultMachineName,
  defaultRunnerBase,
  isValidRunnerName,
  randomName,
  uniqueName,
  uniqueNames,
} from './names';
import { NAME_THEMES, NAME_WORDS } from './nameWords';

describe('name words', () => {
  it('each theme has about 30 short, lowercase, ASCII, distinct words that are valid runner names', () => {
    for (const theme of NAME_THEMES.filter((t) => t !== 'default')) {
      const words = NAME_WORDS[theme as keyof typeof NAME_WORDS];
      expect(words.length, theme).toBeGreaterThanOrEqual(28);
      expect(new Set(words).size, theme).toBe(words.length);
      for (const w of words) {
        expect(w, `${theme}: ${w}`).toMatch(/^[a-z]{2,10}$/);
        expect(isValidRunnerName(w)).toBe(true);
      }
    }
  });
});

describe('valid runner names', () => {
  it('accepts letters, digits, - and _ and cleans the rest', () => {
    expect(isValidRunnerName('build_box-1')).toBe(true);
    expect(isValidRunnerName('Studio Mac')).toBe(false);
    expect(cleanRunnerName('  Studio Mac!  ')).toBe('Studio-Mac');
    expect(cleanRunnerName('a / b')).toBe('a-b');
    expect(cleanRunnerName('---')).toBe('');
  });
});

describe('unique names', () => {
  it('adds -2, -3 on a clash, ignoring case', () => {
    expect(uniqueName('mario', [])).toBe('mario');
    expect(uniqueName('mario', ['Mario'])).toBe('mario-2');
    expect(uniqueName('mario', ['mario', 'mario-2'])).toBe('mario-3');
  });
  it('makes a set of names unique among each other and in the pool', () => {
    expect(uniqueNames('kiwi', 3, ['kiwi'])).toEqual(['kiwi-2', 'kiwi-3', 'kiwi-4']);
    expect(uniqueNames('kiwi', 2, [])).toEqual(['kiwi', 'kiwi-2']);
  });
  it('a counter name ends in the first free numbers', () => {
    const base = 'gameroompc-linux-docker-m';
    expect(uniqueNames(base, 2, [], true)).toEqual([`${base}-1`, `${base}-2`]);
    expect(uniqueNames(base, 2, [`${base}-1`, `${base}-3`], true)).toEqual([
      `${base}-2`,
      `${base}-4`,
    ]);
  });
});

describe('random names', () => {
  it('picks a word of the theme with the random source, never a taken one', () => {
    expect(randomName('fruits', [], () => 0)).toBe('apple');
    expect(randomName('fruits', ['apple'], () => 0)).toBe('pear');
    expect(randomName('colours', [], () => 0.999999)).toBe('jade');
  });
  it('suffixes when every word is taken', () => {
    expect(randomName('colours', [...NAME_WORDS.colours], () => 0)).toBe('red-2');
  });
  it('the default theme has no words: the fallback', () => {
    expect(randomName('default', [], () => 0.5, 'linux-1')).toBe('linux-1');
  });
});

describe('default names', () => {
  it('a machine is named after the computer when known, else <system>-<n>', () => {
    expect(defaultMachineName('linux', 'GameRoomPC', [])).toBe('GameRoomPC');
    expect(defaultMachineName('linux', undefined, [])).toBe('linux-1');
    expect(defaultMachineName('linux', '  ', ['linux-1'])).toBe('linux-2');
    expect(defaultMachineName('macos', 'Mac mini', ['Mac mini'])).toBe('Mac mini-2');
  });
  it('a runner base is machine, system, type and size', () => {
    expect(defaultRunnerBase('GameRoomPC', 'linux', 'docker', 'medium')).toBe(
      'gameroompc-linux-docker-m',
    );
    expect(defaultRunnerBase('Mac mini', 'macos', 'tart', 'large')).toBe(
      'mac-mini-macos-tart-l',
    );
  });
});

describe('checking a typed name', () => {
  it('a runner name with spaces shows the cleaned name', () => {
    expect(checkName('Studio Mac', [], true)).toEqual({
      name: 'Studio-Mac',
      cleaned: true,
      renamed: false,
      empty: false,
    });
  });
  it('a taken name gets a suffix; free text stays whole for a machine', () => {
    expect(checkName('fig', ['fig'], true).name).toBe('fig-2');
    expect(checkName('Studio Mac', [], false)).toMatchObject({
      name: 'Studio Mac',
      cleaned: false,
    });
  });
  it('an empty text is empty', () => {
    expect(checkName('  ', [], true).empty).toBe(true);
    expect(checkName('!!!', [], true).empty).toBe(true);
  });
});
