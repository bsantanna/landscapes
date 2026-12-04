import { userInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { pseudonymise, skillPromptOnly } from './pseudonymise.ts';

describe('pseudonymise', () => {
  it('replaces the home username in paths and as a word, keeping paths as paths', () => {
    const me = userInfo().username;
    expect(pseudonymise(`cd /Users/${me}/dev/landscapes && whoami # ${me}`)).toBe(
      'cd /Users/alice/dev/landscapes && whoami # alice',
    );
  });

  it('replaces any /Users/<x> or /home/<x> name, everywhere it appears', () => {
    expect(pseudonymise('ls /home/bob/x; ls /Users/carol/y; owner bob')).toBe(
      'ls /home/alice/x; ls /Users/alice/y; owner alice',
    );
  });

  it('maps btech.software to corp.example, keeping subdomains', () => {
    expect(pseudonymise('https://llm-gw-eu.btech.software/v1 and btech.software')).toBe(
      'https://llm-gw-eu.corp.example/v1 and corp.example',
    );
  });

  it('redacts secret-shaped strings', () => {
    const b64 = 'cGstbGYtMTIzNDU2Nzg5MDpzay1sZi1hYmNkZWZnaGlqa2xtbm9w';
    expect(pseudonymise('key sk-proj-AbC123xyz789 and pk-lf-0a1b2c3d-4e5f')).toBe(
      'key <fixture-redacted> and <fixture-redacted>',
    );
    expect(pseudonymise('Authorization: Bearer eyJhbGciOi.J9.abc-def')).toBe('Authorization: <fixture-redacted>');
    expect(pseudonymise(`Basic ${b64}`)).toBe('Basic <fixture-redacted>');
    expect(pseudonymise('mail ops@btech.software or a.b+c@example.org')).toBe(
      'mail <fixture-redacted> or <fixture-redacted>',
    );
  });

  it('leaves ordinary text alone, including long paths and words like task-list', () => {
    const text = 'see /opt/workspace/projects/landscapes/frontend/scripts/fixtures and the task-list';
    expect(pseudonymise(text)).toBe(text);
  });
});

describe('skillPromptOnly', () => {
  const header = '[IMPORTANT: User invoked the "world-taste" skill; follow its instructions. Full skill below.]';
  const template = 'WORLD:      <the place, in one line>\nTIME:       <time>\nDIALS:      REALISM <n> · DENSITY <n> · LIFE <n>';
  const block = 'WORLD:      a cabin on a lake\nTIME:       sunset\nDIALS:      REALISM 7 · DENSITY 7 · LIFE 6';
  const skill = `<system-reminder>\nToday: 2026-12-01\n</system-reminder>\n${header}\n\n# world-taste\n\n\`\`\`\n${template}\n\`\`\`\nmore skill text`;

  it('keeps the skill header line and the prompt block after a trailing "User:"', () => {
    const texts = ['<EXTREMELY_IMPORTANT>bootstrap</EXTREMELY_IMPORTANT>', `${skill}\nUser: ${block}`];
    expect(skillPromptOnly('s1', texts)).toEqual([`${header}\n\n${block}`]);
  });

  it('finds the prompt block in a separate user message after the skill, skipping the template', () => {
    const texts = ['<EXTREMELY_IMPORTANT>bootstrap</EXTREMELY_IMPORTANT>', skill, `Please build this.\n\n${block}\n\nThanks`];
    expect(skillPromptOnly('s1', texts)).toEqual([`${header}\n\n${block}`]);
  });

  it('throws, naming the session, when no filled-in WORLD:…DIALS: block is found', () => {
    expect(() => skillPromptOnly('s-bare', ['bootstrap', skill])).toThrow(/s-bare.*WORLD:.*DIALS:/);
    expect(() => skillPromptOnly('s-none', ['hello'])).toThrow(/s-none/);
  });
});
