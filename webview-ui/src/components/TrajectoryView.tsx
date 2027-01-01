import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { detectStepAnomalies } from '../../../shared/anomalies';
import type { NormalizedTrajectory } from '../../../shared/atifTypes';
import {
  evaluateStepVisibility,
  getStepToolNames,
  isUtilityStep,
} from '../../../shared/filters';
import { doesTrajectorySpanMultipleDays } from '../../../shared/formatters';
import { getStepSkills } from '../../../shared/skills';
import { FilterBar } from './FilterBar';
import { MetricsBar } from './MetricsBar';
import { OutlineSidebar } from './OutlineSidebar';
import { StepCard } from './StepCard';
import { ToolsDrawer } from './ToolsDrawer';
import { TrajectoryHeader } from './TrajectoryHeader';

interface TrajectoryViewProps {
  item: NormalizedTrajectory;
  isActive: boolean;
  lightboxOpen: boolean;
  trajectories: NormalizedTrajectory[];
  sessionMap: Record<string, number>;
  trajectoryIdMap: Record<string, number>;
  defaultShowUtility: boolean;
  defaultRenderMarkdown: boolean;
  defaultShowOutline: boolean;
  configVersion: number;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
  onJumpToTrajectory: (targetIndex: number) => void;
}

const NARROW_MEDIA_QUERY = '(max-width: 1023px)';

function getInitialIsNarrow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(NARROW_MEDIA_QUERY).matches;
}

export const TrajectoryView: React.FC<TrajectoryViewProps> = ({
  item,
  isActive,
  lightboxOpen,
  trajectories,
  sessionMap,
  trajectoryIdMap,
  defaultShowUtility,
  defaultRenderMarkdown,
  defaultShowOutline,
  configVersion,
  mediaMap,
  onOpenImage,
  onJumpToTrajectory,
}) => {
  const { trajectory, allSameModel } = item;
  const toolDefs = trajectory.agent.tool_definitions ?? [];

  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [searchText, setSearchText] = useState('');
  const [showUtility, setShowUtility] = useState(defaultShowUtility);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [isNarrow, setIsNarrow] = useState<boolean>(getInitialIsNarrow);
  const [renderMarkdown, setRenderMarkdown] = useState(defaultRenderMarkdown);
  const [showOutline, setShowOutline] = useState<boolean>(
    () => defaultShowOutline && !getInitialIsNarrow()
  );
  const [focusedStepIndex, setFocusedStepIndex] = useState<number>(-1);
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(
    () => new Set()
  );

  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(NARROW_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setIsNarrow(e.matches);
      if (e.matches) {
        setShowOutline(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const lastConfigVersionRef = useRef(configVersion);
  useEffect(() => {
    if (configVersion !== lastConfigVersionRef.current) {
      lastConfigVersionRef.current = configVersion;
      setShowUtility(defaultShowUtility);
      setRenderMarkdown(defaultRenderMarkdown);
      setShowOutline(defaultShowOutline && !isNarrow);
    }
  }, [
    configVersion,
    defaultShowUtility,
    defaultRenderMarkdown,
    defaultShowOutline,
    isNarrow,
  ]);

  const {
    roleCounts,
    usedTools,
    usedSkills,
    hasUtilitySteps,
    stepAnomalies,
    errorStepCount,
    spansMultipleDays,
  } = useMemo(() => {
    const roleMap = new Map<string, number>();
    const toolSet = new Set<string>();
    const skillSet = new Set<string>();
    let utilityFound = false;
    let errCount = 0;

    const anomalies = trajectory.steps.map((step) => {
      const role = step.source || 'unknown';
      roleMap.set(role, (roleMap.get(role) ?? 0) + 1);
      for (const name of getStepToolNames(step)) {
        toolSet.add(name);
      }
      for (const skill of getStepSkills(step)) {
        skillSet.add(skill);
      }
      if (isUtilityStep(step)) {
        utilityFound = true;
      }
      const info = detectStepAnomalies(step);
      if (info.hasError) {
        errCount += 1;
      }
      return info;
    });

    const roleOrder = ['system', 'user', 'agent'];
    const orderedRoles = Array.from(roleMap.entries())
      .sort(([a], [b]) => {
        const ia = roleOrder.indexOf(a);
        const ib = roleOrder.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      })
      .map(([role, count]) => ({ role, count }));

    return {
      roleCounts: orderedRoles,
      usedTools: Array.from(toolSet).sort(),
      usedSkills: Array.from(skillSet).sort(),
      hasUtilitySteps: utilityFound,
      stepAnomalies: anomalies,
      errorStepCount: errCount,
      spansMultipleDays: doesTrajectorySpanMultipleDays(trajectory.steps),
    };
  }, [trajectory.steps]);

  const filterState = useMemo(
    () => ({
      selectedRoles,
      selectedTools,
      selectedSkills,
      searchText,
      showUtility,
      errorsOnly,
    }),
    [selectedRoles, selectedTools, selectedSkills, searchText, showUtility, errorsOnly]
  );

  const stepMeta = useMemo(() => {
    return trajectory.steps.map((step, idx) => {
      const anomaly = stepAnomalies[idx];
      const visibility = evaluateStepVisibility(
        step,
        filterState,
        anomaly.hasError
      );
      return {
        step,
        index: idx,
        anomaly,
        ...visibility,
      };
    });
  }, [trajectory.steps, stepAnomalies, filterState]);

  const focusAndScroll = useCallback((idx: number, expand?: boolean) => {
    setFocusedStepIndex(idx);
    if (expand) {
      setExpandedSteps((prev) => {
        const next = new Set(prev);
        next.add(idx);
        return next;
      });
    }
    requestAnimationFrame(() => {
      stepRefs.current[idx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  }, []);

  const handleToggleStep = useCallback((index: number) => {
    const el = stepRefs.current[index];
    const wasExpandedAndScrolledPast =
      el != null &&
      el.classList.contains('expanded') &&
      el.getBoundingClientRect().top < 0;

    setFocusedStepIndex(index);
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });

    if (wasExpandedAndScrolledPast) {
      requestAnimationFrame(() => {
        const target = stepRefs.current[index];
        if (target) {
          const top = target.getBoundingClientRect().top + window.scrollY - 12;
          window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
        }
      });
    }
  }, []);

  const handleExpandAll = useCallback(() => {
    setExpandedSteps(
      new Set(stepMeta.filter((m) => !m.hidden).map((m) => m.index))
    );
  }, [stepMeta]);

  const handleCollapseAll = useCallback(() => {
    setExpandedSteps(new Set());
  }, []);

  const handleJumpNextError = useCallback(() => {
    const errorIndices = stepMeta
      .filter((m) => !m.hidden && m.anomaly.hasError)
      .map((m) => m.index);
    if (errorIndices.length === 0) {
      return;
    }
    const nextIdx =
      errorIndices.find((idx) => idx > focusedStepIndex) ?? errorIndices[0];
    focusAndScroll(nextIdx, true);
  }, [stepMeta, focusedStepIndex, focusAndScroll]);

  // Keyboard navigation shortcuts (j/k, ArrowUp/Down, Enter/o, /, Escape)
  useEffect(() => {
    if (!isActive || lightboxOpen) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') {
          target?.blur();
        }
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (isNarrow && showOutline) {
          setShowOutline(false);
        } else {
          setFocusedStepIndex(-1);
        }
        return;
      }

      const navigable = stepMeta
        .filter((m) => !m.hidden && !m.dimmed)
        .map((m) => m.index);
      if (navigable.length === 0) {
        return;
      }

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        const curPos = navigable.indexOf(focusedStepIndex);
        const nextIdx =
          curPos === -1
            ? navigable[0]
            : navigable[Math.min(curPos + 1, navigable.length - 1)];
        focusAndScroll(nextIdx, false);
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curPos = navigable.indexOf(focusedStepIndex);
        const prevIdx =
          curPos === -1
            ? navigable[navigable.length - 1]
            : navigable[Math.max(curPos - 1, 0)];
        focusAndScroll(prevIdx, false);
      } else if (
        (e.key === 'Enter' || e.key === 'o') &&
        focusedStepIndex >= 0 &&
        tag !== 'BUTTON'
      ) {
        e.preventDefault();
        handleToggleStep(focusedStepIndex);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isActive,
    lightboxOpen,
    isNarrow,
    showOutline,
    stepMeta,
    focusedStepIndex,
    focusAndScroll,
    handleToggleStep,
  ]);

  const handleToggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleToggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const handleToggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  return (
    <div
      className={`trajectory-layout${showOutline && !isNarrow ? ' with-outline' : ''}`}
    >
      <div className="trajectory-main">
        <TrajectoryHeader item={item} />

        <MetricsBar
          metrics={trajectory.final_metrics}
          toolCount={toolDefs.length}
          errorCount={errorStepCount}
          errorsOnly={errorsOnly}
          toolsOpen={toolsDrawerOpen}
          onToggleTools={() => setToolsDrawerOpen((prev) => !prev)}
          onToggleErrorsOnly={() => setErrorsOnly((prev) => !prev)}
        />

        <ToolsDrawer toolDefs={toolDefs} visible={toolsDrawerOpen} />

        <FilterBar
          roleCounts={roleCounts}
          usedTools={usedTools}
          usedSkills={usedSkills}
          hasUtilitySteps={hasUtilitySteps}
          errorStepCount={errorStepCount}
          selectedRoles={selectedRoles}
          selectedTools={selectedTools}
          selectedSkills={selectedSkills}
          searchText={searchText}
          showUtility={showUtility}
          errorsOnly={errorsOnly}
          renderMarkdown={renderMarkdown}
          showOutline={showOutline}
          searchInputRef={searchInputRef}
          onToggleRole={handleToggleRole}
          onSelectAllRoles={() => setSelectedRoles([])}
          onToggleTool={handleToggleTool}
          onSelectAllTools={() => setSelectedTools([])}
          onToggleSkill={handleToggleSkill}
          onSelectAllSkills={() => setSelectedSkills([])}
          onSearchChange={setSearchText}
          onShowUtilityChange={setShowUtility}
          onToggleErrorsOnly={() => setErrorsOnly((prev) => !prev)}
          onExpandAll={handleExpandAll}
          onCollapseAll={handleCollapseAll}
          onToggleMarkdown={() => setRenderMarkdown((prev) => !prev)}
          onToggleOutline={() => setShowOutline((prev) => !prev)}
        />

        <div className="steps-container">
          {stepMeta.map((meta) => (
            <StepCard
              key={meta.step.step_id ?? meta.index}
              cardRef={(el) => {
                stepRefs.current[meta.index] = el;
              }}
              step={meta.step}
              index={meta.index}
              steps={trajectory.steps}
              allSameModel={allSameModel}
              spansMultipleDays={spansMultipleDays}
              expanded={expandedSteps.has(meta.index)}
              focused={focusedStepIndex === meta.index}
              hidden={meta.hidden}
              dimmed={meta.dimmed}
              anomaly={meta.anomaly}
              renderMarkdown={renderMarkdown}
              mediaMap={mediaMap}
              onOpenImage={onOpenImage}
              onToggle={() => handleToggleStep(meta.index)}
              trajectories={trajectories}
              sessionMap={sessionMap}
              trajectoryIdMap={trajectoryIdMap}
              onJumpToTrajectory={onJumpToTrajectory}
            />
          ))}
        </div>
      </div>

      {showOutline && (
        <OutlineSidebar
          items={stepMeta}
          spansMultipleDays={spansMultipleDays}
          focusedIndex={focusedStepIndex}
          errorCount={errorStepCount}
          isDrawer={isNarrow}
          onClose={() => setShowOutline(false)}
          onSelectStep={(idx) => {
            focusAndScroll(idx, true);
            if (isNarrow) {
              setShowOutline(false);
            }
          }}
          onJumpNextError={handleJumpNextError}
        />
      )}
    </div>
  );
};
