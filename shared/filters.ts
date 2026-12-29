import { detectStepAnomalies } from './anomalies';
import type { AtifStep } from './atifTypes';
import { getToolCallName } from './formatters';
import { getStepSkills } from './skills';

export interface StepFilterState {
  selectedRoles?: string[];
  selectedTools: string[];
  selectedSkills: string[];
  searchText: string;
  showUtility: boolean;
  errorsOnly?: boolean;
}

export interface StepVisibility {
  hidden: boolean;
  dimmed: boolean;
}

export function isUtilityStep(step: AtifStep): boolean {
  return step.extra?.utility === true;
}

export function getStepToolNames(step: AtifStep): string[] {
  if (!Array.isArray(step.tool_calls)) {
    return [];
  }
  const names: string[] = [];
  for (const tc of step.tool_calls) {
    const name = tc.function_name || tc.function?.name || tc.name || '';
    if (name) {
      names.push(name);
    }
  }
  return names;
}

export function getStepSearchText(step: AtifStep): string {
  const parts: string[] = [];
  if (step.message != null) {
    parts.push(
      typeof step.message === 'string'
        ? step.message
        : JSON.stringify(step.message)
    );
  }
  if (step.reasoning_content) {
    parts.push(step.reasoning_content);
  }
  if (step.source) {
    parts.push(step.source);
  }
  if (step.compaction?.summary) {
    parts.push(step.compaction.summary);
  }
  if (step.error?.message) {
    parts.push(step.error.message);
  }
  if (step.error?.code) {
    parts.push(step.error.code);
  }
  if (Array.isArray(step.tool_calls)) {
    for (const tc of step.tool_calls) {
      const name = getToolCallName(tc);
      if (name) {
        parts.push(name);
      }
      const args = tc.arguments ?? tc.function?.arguments;
      if (args != null) {
        parts.push(typeof args === 'string' ? args : JSON.stringify(args));
      }
      if (tc.error?.message) {
        parts.push(tc.error.message);
      }
      if (tc.error?.code) {
        parts.push(tc.error.code);
      }
    }
  }
  if (step.observation?.results) {
    for (const result of step.observation.results) {
      if (result.content != null) {
        parts.push(
          typeof result.content === 'string'
            ? result.content
            : JSON.stringify(result.content)
        );
      }
    }
  }
  return parts.join(' ').toLowerCase();
}

export function evaluateStepVisibility(
  step: AtifStep,
  filterState: StepFilterState,
  precomputedHasError?: boolean
): StepVisibility {
  if (isUtilityStep(step) && !filterState.showUtility) {
    return { hidden: true, dimmed: false };
  }

  let match = true;

  if (filterState.selectedRoles && filterState.selectedRoles.length > 0) {
    const role = step.source || 'unknown';
    if (!filterState.selectedRoles.includes(role)) {
      match = false;
    }
  }

  if (match && filterState.errorsOnly) {
    const hasError = precomputedHasError ?? detectStepAnomalies(step).hasError;
    if (!hasError) {
      match = false;
    }
  }

  if (match && filterState.selectedTools.length > 0) {
    const stepTools = getStepToolNames(step);
    const hasTool = filterState.selectedTools.some((tool) =>
      stepTools.includes(tool)
    );
    if (!hasTool) {
      match = false;
    }
  }

  if (match && filterState.selectedSkills.length > 0) {
    const stepSkills = getStepSkills(step);
    const hasSkill = filterState.selectedSkills.some((skill) =>
      stepSkills.includes(skill)
    );
    if (!hasSkill) {
      match = false;
    }
  }

  const query = filterState.searchText.toLowerCase().trim();
  if (match && query) {
    const text = getStepSearchText(step);
    if (!text.includes(query)) {
      match = false;
    }
  }

  return {
    hidden: false,
    dimmed: !match,
  };
}
