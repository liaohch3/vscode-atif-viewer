import { describe, expect, it } from 'vitest';
import type { AtifStep } from '../shared/atifTypes';
import {
  evaluateStepVisibility,
  getStepSearchText,
  getStepToolNames,
} from '../shared/filters';

describe('filters', () => {
  const step: AtifStep = {
    source: 'agent',
    message: 'Inspecting configuration file',
    reasoning_content: 'Need to check timeout value',
    tool_calls: [
      {
        function_name: 'read_file',
        arguments: { filePath: '.github/skills/code-review/SKILL.md' },
      },
    ],
    observation: {
      results: [{ content: 'timeout=30s' }],
    },
  };

  const errorStep: AtifStep = {
    source: 'agent',
    message: 'Running tests',
    tool_calls: [
      {
        tool_call_id: 't1',
        function_name: 'Bash',
        canonical: { shell_command: { exit_code: 1 } },
      },
    ],
  };

  const utilityStep: AtifStep = {
    source: 'system',
    message: 'Heartbeat',
    extra: { utility: true },
  };

  it('extracts tool names and searchable text across fields', () => {
    expect(getStepToolNames(step)).toEqual(['read_file']);
    const text = getStepSearchText(step);
    expect(text).toContain('configuration');
    expect(text).toContain('timeout value');
    expect(text).toContain('read_file');
    expect(text).toContain('code-review');
    expect(text).toContain('timeout=30s');
  });

  it('hides utility steps when showUtility is false', () => {
    expect(
      evaluateStepVisibility(utilityStep, {
        selectedTools: [],
        selectedSkills: [],
        searchText: '',
        showUtility: false,
      })
    ).toEqual({ hidden: true, dimmed: false });
  });

  it('supports role filtering and errorsOnly filtering', () => {
    expect(
      evaluateStepVisibility(step, {
        selectedRoles: ['user'],
        selectedTools: [],
        selectedSkills: [],
        searchText: '',
        showUtility: true,
      })
    ).toEqual({ hidden: false, dimmed: true });

    expect(
      evaluateStepVisibility(step, {
        selectedRoles: ['agent'],
        selectedTools: [],
        selectedSkills: [],
        searchText: '',
        showUtility: true,
        errorsOnly: true,
      })
    ).toEqual({ hidden: false, dimmed: true });

    expect(
      evaluateStepVisibility(errorStep, {
        selectedRoles: ['agent'],
        selectedTools: [],
        selectedSkills: [],
        searchText: '',
        showUtility: true,
        errorsOnly: true,
      })
    ).toEqual({ hidden: false, dimmed: false });
  });

  it('supports combined tool, skill, and search filters with dimming', () => {
    expect(
      evaluateStepVisibility(step, {
        selectedTools: ['read_file', 'run_tests'],
        selectedSkills: ['code-review'],
        searchText: 'TIMEOUT=30S',
        showUtility: true,
      })
    ).toEqual({ hidden: false, dimmed: false });

    expect(
      evaluateStepVisibility(step, {
        selectedTools: ['run_tests'],
        selectedSkills: [],
        searchText: '',
        showUtility: true,
      })
    ).toEqual({ hidden: false, dimmed: true });
  });
});
