import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { extractMediaPaths } from '../../shared/formatters';
import { parseAtifDocument } from '../../shared/parser';
import type {
  ExtensionToWebviewMessage,
  SupportedLocale,
  WebviewConfig,
} from '../../src/types/messages';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { isVsCodeWebview, postToExtension } from './vscodeApi';
import { ErrorView } from './components/ErrorView';
import { ImageLightbox } from './components/ImageLightbox';
import { TrajectoryTabs } from './components/TrajectoryTabs';
import { TrajectoryView } from './components/TrajectoryView';

const DEFAULT_CONFIG: WebviewConfig = {
  showUtilitySteps: true,
  locale: 'en',
  renderMarkdown: true,
  showOutline: true,
};

const LoadingState: React.FC = () => {
  const { t } = useI18n();
  return <div className="loading-container">{t('loading')}</div>;
};

export const App: React.FC = () => {
  const [rawText, setRawText] = useState<string | null>(null);
  const [config, setConfig] = useState<WebviewConfig>(DEFAULT_CONFIG);
  const [localeOverride, setLocaleOverride] =
    useState<SupportedLocale | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mediaMap, setMediaMap] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{
    src: string;
    caption?: string;
  } | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<ExtensionToWebviewMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') {
        return;
      }
      if (msg.type === 'update') {
        setRawText(msg.text);
        setConfig((prev) => {
          if (
            prev.showUtilitySteps !== msg.config.showUtilitySteps ||
            prev.renderMarkdown !== msg.config.renderMarkdown ||
            prev.showOutline !== msg.config.showOutline
          ) {
            setConfigVersion((v) => v + 1);
          }
          if (prev.locale !== msg.config.locale) {
            setLocaleOverride(null);
          }
          return msg.config;
        });
      } else if (msg.type === 'config') {
        setConfig(msg.config);
        setLocaleOverride(null);
        setConfigVersion((v) => v + 1);
      } else if (msg.type === 'mediaResolved') {
        setMediaMap((prev) => ({ ...prev, ...msg.resolved }));
      }
    };

    window.addEventListener('message', handleMessage);

    if (isVsCodeWebview()) {
      postToExtension({ type: 'ready' });
    } else if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      const themeParam = params.get('theme');
      if (themeParam === 'light') {
        document.body.classList.add('vscode-light');
      } else if (themeParam === 'dark') {
        document.body.classList.remove('vscode-light');
      }

      const langParam = params.get('lang');
      const devLocale: SupportedLocale =
        langParam === 'zh-CN' || langParam === 'en'
          ? langParam
          : navigator.language.toLowerCase().startsWith('zh')
            ? 'zh-CN'
            : 'en';
      setConfig((prev) => ({ ...prev, locale: devLocale }));

      const localPath = params.get('localPath');
      const sampleFile = params.get('file') || 'sample-trajectory.json';
      const fetchUrl = localPath
        ? `/__dev_file?path=${encodeURIComponent(localPath)}`
        : `/${sampleFile}`;
      fetch(fetchUrl)
        .then((res) => (res.ok ? res.text() : Promise.reject(res.statusText)))
        .then((text) => setRawText(text))
        .catch(() => setRawText(''));
    }

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  const parsed = useMemo(() => {
    if (rawText === null) {
      return null;
    }
    return parseAtifDocument(rawText);
  }, [rawText]);

  useEffect(() => {
    if (parsed && parsed.ok && activeIndex >= parsed.trajectories.length) {
      setActiveIndex(0);
    }
  }, [parsed, activeIndex]);

  useEffect(() => {
    if (!parsed || !parsed.ok || !isVsCodeWebview()) {
      return;
    }
    const paths = extractMediaPaths(parsed.trajectories);
    if (paths.length > 0) {
      postToExtension({ type: 'resolveMedia', paths });
    }
  }, [parsed]);

  const effectiveLocale = localeOverride ?? config.locale;
  const handleToggleLocale = useCallback(() => {
    setLocaleOverride((prev) => {
      const current = prev ?? config.locale;
      return current === 'zh-CN' ? 'en' : 'zh-CN';
    });
  }, [config.locale]);

  const handleOpenImage = useCallback((src: string, caption?: string) => {
    setLightbox({ src, caption });
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightbox(null);
  }, []);

  return (
    <I18nProvider locale={effectiveLocale} onToggleLocale={handleToggleLocale}>
      {parsed === null ? (
        <LoadingState />
      ) : !parsed.ok ? (
        <ErrorView title={parsed.errorTitle} message={parsed.errorMessage} />
      ) : (
        <div>
          {parsed.trajectories.length > 1 && (
            <TrajectoryTabs
              trajectories={parsed.trajectories}
              activeIndex={
                activeIndex < parsed.trajectories.length ? activeIndex : 0
              }
              onSelect={setActiveIndex}
            />
          )}

          {parsed.trajectories.map((item) => {
            const safeActive =
              activeIndex < parsed.trajectories.length ? activeIndex : 0;
            const isActive = item.index === safeActive;
            return (
              <div
                key={item.paneId}
                className={`trajectory-pane${isActive ? ' active' : ''}`}
              >
                <TrajectoryView
                  item={item}
                  isActive={isActive}
                  lightboxOpen={lightbox !== null}
                  trajectories={parsed.trajectories}
                  sessionMap={parsed.sessionMap}
                  trajectoryIdMap={parsed.trajectoryIdMap}
                  defaultShowUtility={config.showUtilitySteps}
                  defaultRenderMarkdown={config.renderMarkdown}
                  defaultShowOutline={config.showOutline}
                  configVersion={configVersion}
                  mediaMap={mediaMap}
                  onOpenImage={handleOpenImage}
                  onJumpToTrajectory={setActiveIndex}
                />
              </div>
            );
          })}

          {lightbox && (
            <ImageLightbox
              src={lightbox.src}
              caption={lightbox.caption}
              onClose={handleCloseLightbox}
            />
          )}
        </div>
      )}
    </I18nProvider>
  );
};
