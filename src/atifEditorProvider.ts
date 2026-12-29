import * as crypto from 'node:crypto';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type {
  ExtensionToWebviewMessage,
  SupportedLocale,
  WebviewConfig,
  WebviewToExtensionMessage,
} from './types/messages';

const CONFIG_SECTION = 'atifViewer';
const MAX_INLINE_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

const INLINE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm',
  '.aiff': 'audio/aiff',
};

function isAbsoluteFilePath(filePath: string): boolean {
  return filePath.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(filePath);
}

function isInsideRoot(targetFsPath: string, rootFsPath: string): boolean {
  const normalizedTarget = path.resolve(targetFsPath);
  const normalizedRoot = path.resolve(rootFsPath);
  const rootWithSep = normalizedRoot.endsWith(path.sep)
    ? normalizedRoot
    : normalizedRoot + path.sep;
  return (
    normalizedTarget === normalizedRoot ||
    normalizedTarget.startsWith(rootWithSep)
  );
}

export class AtifEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = 'atifViewer';

  constructor(private readonly extensionUri: vscode.Uri) {}

  public static register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new AtifEditorProvider(context.extensionUri);
    return vscode.window.registerCustomEditorProvider(
      AtifEditorProvider.viewType,
      provider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
        supportsMultipleEditorsPerDocument: false,
      }
    );
  }

  public resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): void {
    const webviewRoot = vscode.Uri.joinPath(
      this.extensionUri,
      'dist',
      'webview'
    );
    const docDir = vscode.Uri.joinPath(document.uri, '..');
    const workspaceRoots = (vscode.workspace.workspaceFolders ?? []).map(
      (f) => f.uri
    );
    const localResourceRoots = [webviewRoot, docDir, ...workspaceRoots];

    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots,
    };

    webviewPanel.iconPath = new vscode.ThemeIcon('type-hierarchy-sub');
    webviewPanel.webview.html = this.getHtml(webviewPanel.webview, webviewRoot);

    const postMessage = (message: ExtensionToWebviewMessage) => {
      void webviewPanel.webview.postMessage(message);
    };

    const getConfig = (): WebviewConfig => {
      const cfg = vscode.workspace.getConfiguration(CONFIG_SECTION);
      const rawLang = cfg.get<string>('language', 'auto');
      let locale: SupportedLocale;
      if (rawLang === 'zh-CN' || rawLang === 'en') {
        locale = rawLang;
      } else {
        locale = vscode.env.language.toLowerCase().startsWith('zh')
          ? 'zh-CN'
          : 'en';
      }
      return {
        showUtilitySteps: cfg.get<boolean>('showUtilitySteps', true),
        locale,
        renderMarkdown: cfg.get<boolean>('renderMarkdown', true),
        showOutline: cfg.get<boolean>('showOutline', true),
      };
    };

    const sendDocumentUpdate = () => {
      postMessage({
        type: 'update',
        text: document.getText(),
        config: getConfig(),
      });
    };

    let debounceTimer: NodeJS.Timeout | undefined;
    const changeSubscription = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() !== document.uri.toString()) {
        return;
      }
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      debounceTimer = setTimeout(() => {
        sendDocumentUpdate();
      }, 120);
    });

    const configSubscription = vscode.workspace.onDidChangeConfiguration(
      (e) => {
        if (e.affectsConfiguration(CONFIG_SECTION)) {
          postMessage({
            type: 'config',
            config: getConfig(),
          });
        }
      }
    );

    const messageSubscription = webviewPanel.webview.onDidReceiveMessage(
      (message: WebviewToExtensionMessage) => {
        if (!message || typeof message !== 'object') {
          return;
        }
        switch (message.type) {
          case 'ready':
            sendDocumentUpdate();
            break;
          case 'openFile':
            if (typeof message.path === 'string' && message.path.length > 0) {
              void this.openReferencedFile(document.uri, message.path);
            }
            break;
          case 'revealLine':
            if (typeof message.line === 'number' && Number.isFinite(message.line)) {
              void this.revealSourceLine(document, message.line);
            }
            break;
          case 'resolveMedia':
            if (Array.isArray(message.paths) && message.paths.length > 0) {
              const allowExternalMedia = vscode.workspace
                .getConfiguration(CONFIG_SECTION)
                .get<boolean>('allowExternalMedia', false);
              void this.resolveMediaPaths(
                webviewPanel.webview,
                docDir,
                workspaceRoots,
                localResourceRoots,
                message.paths,
                allowExternalMedia
              ).then((resolved) => {
                if (Object.keys(resolved).length > 0) {
                  postMessage({ type: 'mediaResolved', resolved });
                }
              });
            }
            break;
          case 'copyText':
            if (typeof message.text === 'string') {
              void vscode.env.clipboard.writeText(message.text);
            }
            break;
        }
      }
    );

    webviewPanel.onDidDispose(() => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      changeSubscription.dispose();
      configSubscription.dispose();
      messageSubscription.dispose();
    });
  }

  private async revealSourceLine(
    document: vscode.TextDocument,
    oneBasedLine: number
  ): Promise<void> {
    const maxLine = Math.max(0, document.lineCount - 1);
    const targetLine = Math.max(0, Math.min(Math.floor(oneBasedLine) - 1, maxLine));
    const pos = new vscode.Position(targetLine, 0);
    const range = new vscode.Range(pos, pos);
    const editor = await vscode.window.showTextDocument(document, {
      viewColumn: vscode.ViewColumn.Beside,
      preserveFocus: false,
      selection: range,
    });
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
  }

  private async resolveMediaPaths(
    webview: vscode.Webview,
    docDir: vscode.Uri,
    workspaceRoots: vscode.Uri[],
    localResourceRoots: vscode.Uri[],
    requestedPaths: string[],
    allowExternalMedia: boolean
  ): Promise<Record<string, string>> {
    const resolved: Record<string, string> = {};
    const unique = Array.from(new Set(requestedPaths));

    for (const rawPath of unique) {
      if (
        !rawPath ||
        rawPath.startsWith('http://') ||
        rawPath.startsWith('https://') ||
        rawPath.startsWith('data:')
      ) {
        continue;
      }

      const candidates: vscode.Uri[] = [];
      if (rawPath.startsWith('file://')) {
        try {
          candidates.push(vscode.Uri.parse(rawPath));
        } catch {
          continue;
        }
      } else if (isAbsoluteFilePath(rawPath)) {
        candidates.push(vscode.Uri.file(rawPath));
      } else {
        const normalized = rawPath.replace(/\\/g, '/');
        candidates.push(vscode.Uri.joinPath(docDir, normalized));
        for (const wsRoot of workspaceRoots) {
          candidates.push(vscode.Uri.joinPath(wsRoot, normalized));
        }
      }

      let foundUri: vscode.Uri | null = null;
      let foundStat: vscode.FileStat | null = null;
      for (const candidate of candidates) {
        try {
          const stat = await vscode.workspace.fs.stat(candidate);
          if ((stat.type & vscode.FileType.File) !== 0) {
            foundUri = candidate;
            foundStat = stat;
            break;
          }
        } catch {
          // Try next candidate
        }
      }

      if (!foundUri || !foundStat) {
        continue;
      }

      const insideAllowed = localResourceRoots.some((root) =>
        isInsideRoot(foundUri!.fsPath, root.fsPath)
      );
      if (insideAllowed) {
        resolved[rawPath] = webview.asWebviewUri(foundUri).toString();
        continue;
      }

      if (!allowExternalMedia) {
        continue;
      }

      // Optional fallback for local files outside workspace (disabled by default)
      const ext = path.extname(foundUri.fsPath).toLowerCase();
      const mime = INLINE_MIME_BY_EXT[ext];
      if (mime && foundStat.size <= MAX_INLINE_MEDIA_BYTES) {
        try {
          const bytes = await vscode.workspace.fs.readFile(foundUri);
          resolved[rawPath] = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
        } catch {
          // Ignore unreadable media file
        }
      }
    }

    return resolved;
  }

  private async openReferencedFile(
    docUri: vscode.Uri,
    refPath: string
  ): Promise<void> {
    const normalizedPath = refPath.replace(/\\/g, '/');
    const sourceDir = vscode.Uri.joinPath(docUri, '..');
    const uri = isAbsoluteFilePath(refPath)
      ? vscode.Uri.file(refPath)
      : vscode.Uri.joinPath(sourceDir, normalizedPath);

    try {
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
    } catch {
      void vscode.window.showErrorMessage(
        `Could not open referenced trajectory: ${refPath}`
      );
    }
  }

  private getHtml(
    webview: vscode.Webview,
    webviewRoot: vscode.Uri
  ): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(webviewRoot, 'webview.js')
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(webviewRoot, 'webview.css')
    );

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${webview.cspSource}; font-src ${webview.cspSource}; img-src ${webview.cspSource} https: data:; media-src ${webview.cspSource} https: data:; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ATIF Viewer</title>
  <link rel="stylesheet" href="${styleUri}">
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}
