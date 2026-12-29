import type { AtifStep } from './atifTypes';

export const SKILL_PATH_PATTERN = String.raw`(?:^|[/\\]+)(?:\.(?:github|claude|agents|copilot)[/\\]+skills|\.copilot[/\\]+installed-plugins(?:[/\\]+[^/\\\s"']+)+[/\\]+skills|\.vscode(?:-insiders)?[/\\]+extensions(?:[/\\]+[^/\\\s"']+)+[/\\]+skills)[/\\]+([^/\\\s"']+)`;

export function collectSkillsFromValue(val: unknown, out: Set<string>): void {
  if (val == null) {
    return;
  }

  if (typeof val === 'string') {
    const re = new RegExp(SKILL_PATH_PATTERN, 'g');
    let match: RegExpExecArray | null;
    while ((match = re.exec(val)) !== null) {
      if (match[1]) {
        out.add(match[1]);
      }
    }
    return;
  }

  if (Array.isArray(val)) {
    for (const item of val) {
      collectSkillsFromValue(item, out);
    }
    return;
  }

  if (typeof val === 'object') {
    for (const key of Object.keys(val as Record<string, unknown>)) {
      collectSkillsFromValue((val as Record<string, unknown>)[key], out);
    }
  }
}

export function getStepSkills(step: AtifStep): string[] {
  const found = new Set<string>();
  if (Array.isArray(step.tool_calls)) {
    for (const tc of step.tool_calls) {
      let args: unknown = tc.arguments ?? tc.function?.arguments;
      if (typeof args === 'string') {
        try {
          args = JSON.parse(args);
        } catch {
          // Leave as raw string so paths embedded in plain text are still detected.
        }
      }
      collectSkillsFromValue(args, found);

      // ATIF v2.0 canonical skill actions
      if (tc.canonical) {
        const skillRefs = [
          tc.canonical.skill_activate,
          tc.canonical.skill_reference,
          tc.canonical.skill_script,
        ];
        for (const ref of skillRefs) {
          if (!ref) {
            continue;
          }
          if (typeof ref.name === 'string' && ref.name.trim()) {
            found.add(ref.name.trim());
          } else {
            collectSkillsFromValue(ref.path ?? ref.uri, found);
          }
        }
      }
    }
  }
  return Array.from(found);
}
