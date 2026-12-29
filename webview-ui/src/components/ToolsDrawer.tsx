import React, { useMemo, useState } from 'react';
import type { AtifToolDefinition } from '../../../shared/atifTypes';
import { useI18n } from '../i18n/I18nContext';

interface ToolsDrawerProps {
  toolDefs: AtifToolDefinition[];
  visible: boolean;
}

export const ToolsDrawer: React.FC<ToolsDrawerProps> = ({
  toolDefs,
  visible,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const filteredTools = useMemo(() => {
    const q = query.toLowerCase().trim();
    return toolDefs
      .map((td, idx) => {
        const fn = td.function ?? td;
        return {
          key: fn.name || `tool-${idx}`,
          fn,
          executor: td.executor,
          mcpServer: td.mcp_server,
        };
      })
      .filter(({ fn }) => {
        if (!q) {
          return true;
        }
        return (fn.name || '').toLowerCase().includes(q);
      });
  }, [toolDefs, query]);

  if (toolDefs.length === 0) {
    return null;
  }

  const toggleItem = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <div className={`tools-list${visible ? ' visible' : ''}`}>
      <hr />
      <div className="tools-filter-bar">
        <label>{t('filterSearch')}</label>
        <input
          type="text"
          value={query}
          placeholder={t('toolsSearchPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {filteredTools.map(({ key, fn, executor, mcpServer }) => {
        const isOpen = expanded.has(key);
        const params = fn.parameters ?? fn.input_schema;
        const properties = params?.properties;
        const required = params?.required ?? [];
        return (
          <div key={key} className={`tool-item${isOpen ? ' expanded' : ''}`}>
            <button
              type="button"
              className="tool-item-header"
              aria-expanded={isOpen}
              onClick={() => toggleItem(key)}
            >
              <span className="tool-item-name">{fn.name || 'unknown'}</span>
              {executor && <span className="meta-pill">{executor}</span>}
              {mcpServer && <span className="meta-pill">{mcpServer}</span>}
              <span className="tool-item-chevron" aria-hidden="true">
                ▶
              </span>
            </button>
            {isOpen && (
              <div className="tool-item-body">
                {fn.description && (
                  <div className="tool-item-desc">{fn.description}</div>
                )}
                {properties && (
                  <div className="tool-item-params">
                    {Object.keys(properties).map((pName) => {
                      const prop = properties[pName];
                      return (
                        <div key={pName} className="tool-param">
                          <span className="tool-param-name">{pName}</span>
                          {prop.type && (
                            <span className="tool-param-type">{prop.type}</span>
                          )}
                          {required.includes(pName) && (
                            <span className="tool-param-required">
                              {t('badgeRequired')}
                            </span>
                          )}
                          {prop.description && (
                            <div className="tool-param-desc">
                              {prop.description}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      <hr />
    </div>
  );
};
