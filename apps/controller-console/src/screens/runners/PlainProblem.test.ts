// runners R5.202: a failed add says its problem once, in one plain sentence with one next action; the raw text
// stays in the Command log.
import { describe, expect, it } from 'vitest';
import { plainProblem } from './kinds';

describe('plainProblem', () => {
  it('names a service that belongs to another program and says what to do', () => {
    const p = plainProblem(
      'service of another program: the Windows service actions.runner.o-r.box-r7 belongs to another program (C:\\Tools\\x.exe); crsp did not touch it',
    );
    expect(p.what).toBe(
      'The Windows service actions.runner.o-r.box-r7 belongs to another program, so crsp left it alone.',
    );
    expect(p.next).toBe('Add the runner again with another name.');
  });

  it('turns the raw "already exists" text into one plain sentence without the raw words', () => {
    const p = plainProblem(
      "register service: powershell exited 1: Service 'CRSP runner box-1' cannot be created ... The specified service already exists",
    );
    expect(p.what).toBe('Windows already had a runner service with this name.');
    expect(p.what + p.next).not.toMatch(/powershell|exited 1/);
  });

  it('says a service stuck in deletion in plain words', () => {
    expect(plainProblem('old service still marked for deletion: x').what).toMatch(
      /still removing/,
    );
  });

  it('keeps any other reason as one sentence with the usual next action', () => {
    const p = plainProblem('GitHub refused the token');
    expect(p.what).toBe('GitHub refused the token.');
    expect(p.next).toMatch(/Open Runners/);
  });
});
