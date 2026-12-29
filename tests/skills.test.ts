import { describe, expect, it } from 'vitest';
import { getStepSkills } from '../shared/skills';

describe('skills detection', () => {
  it('detects skills across all supported directories and platforms', () => {
    const skills = getStepSkills({
      tool_calls: [
        { arguments: { path: '.github/skills/code-review/SKILL.md' } },
        { arguments: { path: '/home/u/.claude/skills/testing/guide.md' } },
        { arguments: { path: 'C:\\repo\\.agents\\skills\\deploy\\SKILL.md' } },
        { arguments: { path: '~/.copilot/skills/refactor/SKILL.md' } },
        {
          arguments: {
            nested: {
              file: '.copilot/installed-plugins/org/my-plugin/skills/audit/SKILL.md',
            },
          },
        },
        {
          arguments: JSON.stringify({
            path: '/Users/me/.vscode/extensions/pub.ext-1.0/skills/lint/SKILL.md',
          }),
        },
        {
          arguments: {
            path: '/Users/me/.vscode-insiders/extensions/pub.ext/skills/debug/sub/ref.md',
          },
        },
      ],
    });

    expect(skills).toEqual([
      'code-review',
      'testing',
      'deploy',
      'refactor',
      'audit',
      'lint',
      'debug',
    ]);
  });

  it('detects ATIF v2.0 canonical skill actions', () => {
    const skills = getStepSkills({
      tool_calls: [
        {
          function_name: 'use_skill',
          canonical: {
            type: 'skill_activate',
            skill_activate: { name: 'pytest-helper' },
          },
        },
        {
          function_name: 'read_skill_ref',
          canonical: {
            type: 'skill_reference',
            skill_reference: { path: '.github/skills/security-audit/ref.md' },
          },
        },
        {
          function_name: 'run_skill_script',
          canonical: {
            type: 'skill_script',
            skill_script: { name: 'db-migrate' },
          },
        },
      ],
    });

    expect(skills).toEqual(['pytest-helper', 'security-audit', 'db-migrate']);
  });

  it('deduplicates repeated skill reads and ignores unrelated paths', () => {
    const skills = getStepSkills({
      tool_calls: [
        { arguments: { path: '.github/skills/alpha/SKILL.md' } },
        { arguments: { path: '.github/skills/alpha/examples/one.md' } },
        { arguments: { path: 'src/skills/not-dot-dir/SKILL.md' } },
        { arguments: { path: 'README.md' } },
      ],
    });

    expect(skills).toEqual(['alpha']);
  });
});
