export type SupportedLocale = 'en' | 'zh-CN';

export interface WebviewConfig {
  showUtilitySteps: boolean;
  locale: SupportedLocale;
  renderMarkdown: boolean;
  showOutline: boolean;
}

export type ExtensionToWebviewMessage =
  | {
      type: 'update';
      text: string;
      config: WebviewConfig;
    }
  | {
      type: 'config';
      config: WebviewConfig;
    }
  | {
      type: 'mediaResolved';
      resolved: Record<string, string>;
    };

export type WebviewToExtensionMessage =
  | { type: 'ready' }
  | { type: 'openFile'; path: string }
  | { type: 'revealLine'; line: number }
  | { type: 'resolveMedia'; paths: string[] }
  | { type: 'copyText'; text: string };
