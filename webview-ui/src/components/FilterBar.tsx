import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface RoleCount {
  role: string;
  count: number;
}

interface FilterBarProps {
  roleCounts: RoleCount[];
  usedTools: string[];
  usedSkills: string[];
  hasUtilitySteps: boolean;
  errorStepCount: number;
  selectedRoles: string[];
  selectedTools: string[];
  selectedSkills: string[];
  searchText: string;
  showUtility: boolean;
  errorsOnly: boolean;
  renderMarkdown: boolean;
  showOutline: boolean;
  searchInputRef?: React.Ref<HTMLInputElement>;
  onToggleRole: (role: string) => void;
  onSelectAllRoles: () => void;
  onToggleTool: (tool: string) => void;
  onSelectAllTools: () => void;
  onToggleSkill: (skill: string) => void;
  onSelectAllSkills: () => void;
  onSearchChange: (text: string) => void;
  onShowUtilityChange: (show: boolean) => void;
  onToggleErrorsOnly: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onToggleMarkdown: () => void;
  onToggleOutline: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  roleCounts,
  usedTools,
  usedSkills,
  hasUtilitySteps,
  errorStepCount,
  selectedRoles,
  selectedTools,
  selectedSkills,
  searchText,
  showUtility,
  errorsOnly,
  renderMarkdown,
  showOutline,
  searchInputRef,
  onToggleRole,
  onSelectAllRoles,
  onToggleTool,
  onSelectAllTools,
  onToggleSkill,
  onSelectAllSkills,
  onSearchChange,
  onShowUtilityChange,
  onToggleErrorsOnly,
  onExpandAll,
  onCollapseAll,
  onToggleMarkdown,
  onToggleOutline,
}) => {
  const { t, toggleLocale } = useI18n();
  const allRolesActive = selectedRoles.length === 0;
  const allToolsActive = selectedTools.length === 0;
  const allSkillsActive = selectedSkills.length === 0;

  const getRoleLabel = (role: string): string => {
    if (role === 'system') return t('roleSystem');
    if (role === 'user') return t('roleUser');
    if (role === 'agent') return t('roleAgent');
    return role;
  };

  return (
    <div className="filter-bar">
      <div className="action-toolbar">
        <button
          type="button"
          className="toolbar-btn"
          onClick={onExpandAll}
          title={t('actionExpandAll')}
        >
          <span className="codicon codicon-expand-all" />
          <span>{t('actionExpandAll')}</span>
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={onCollapseAll}
          title={t('actionCollapseAll')}
        >
          <span className="codicon codicon-collapse-all" />
          <span>{t('actionCollapseAll')}</span>
        </button>
        <button
          type="button"
          className={`toolbar-btn${renderMarkdown ? ' active' : ''}`}
          aria-pressed={renderMarkdown}
          onClick={onToggleMarkdown}
        >
          <span className="codicon codicon-markdown" />
          <span>
            {renderMarkdown ? t('actionMarkdown') : t('actionRawText')}
          </span>
        </button>
        <button
          type="button"
          className={`toolbar-btn${showOutline ? ' active' : ''}`}
          aria-pressed={showOutline}
          onClick={onToggleOutline}
        >
          <span className="codicon codicon-list-tree" />
          <span>{t('actionOutline')}</span>
        </button>
        <button
          type="button"
          className="toolbar-btn toolbar-btn-end"
          onClick={toggleLocale}
        >
          <span className="codicon codicon-globe" />
          <span>{t('actionLangToggle')}</span>
        </button>
      </div>

      {roleCounts.length > 0 && (
        <div className="filter-row">
          <span className="filter-row-label">{t('filterRoles')}</span>
          <div className="filter-tools">
            <button
              type="button"
              className={`filter-tool-btn${allRolesActive ? ' active' : ''}`}
              onClick={onSelectAllRoles}
            >
              {t('filterAll')}
            </button>
            {roleCounts.map(({ role, count }) => (
              <button
                key={role}
                type="button"
                className={`filter-tool-btn${selectedRoles.includes(role) ? ' active' : ''}`}
                onClick={() => onToggleRole(role)}
              >
                {getRoleLabel(role)} ({count})
              </button>
            ))}
          </div>
        </div>
      )}

      {usedTools.length > 0 && (
        <div className="filter-row">
          <span className="filter-row-label">{t('filterTools')}</span>
          <div className="filter-tools">
            <button
              type="button"
              className={`filter-tool-btn${allToolsActive ? ' active' : ''}`}
              onClick={onSelectAllTools}
            >
              {t('filterAll')}
            </button>
            {usedTools.map((name) => (
              <button
                key={name}
                type="button"
                className={`filter-tool-btn${selectedTools.includes(name) ? ' active' : ''}`}
                onClick={() => onToggleTool(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {usedSkills.length > 0 && (
        <div className="filter-row">
          <span className="filter-row-label">{t('filterSkills')}</span>
          <div className="filter-skills">
            <button
              type="button"
              className={`filter-skill-btn${allSkillsActive ? ' active' : ''}`}
              onClick={onSelectAllSkills}
            >
              {t('filterAll')}
            </button>
            {usedSkills.map((name) => (
              <button
                key={name}
                type="button"
                className={`filter-skill-btn${selectedSkills.includes(name) ? ' active' : ''}`}
                onClick={() => onToggleSkill(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {(hasUtilitySteps || errorStepCount > 0) && (
        <div className="filter-row">
          <span className="filter-row-label">{t('filterView')}</span>
          <div className="filter-view-controls">
            {errorStepCount > 0 && (
              <button
                type="button"
                className={`filter-error-btn${errorsOnly ? ' active' : ''}`}
                aria-pressed={errorsOnly}
                onClick={onToggleErrorsOnly}
              >
                <span className="codicon codicon-error" />
                <span>
                  {t('filterErrorsOnly')} ({errorStepCount})
                </span>
              </button>
            )}
            {hasUtilitySteps && (
              <div className="filter-toggle">
                <label>
                  <input
                    type="checkbox"
                    checked={showUtility}
                    onChange={(e) => onShowUtilityChange(e.target.checked)}
                  />
                  {t('filterUtilitySteps')}
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="filter-text">
        <label className="filter-row-label">{t('filterSearch')}</label>
        <input
          ref={searchInputRef}
          type="text"
          value={searchText}
          placeholder={t('filterSearchPlaceholder')}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    </div>
  );
};
