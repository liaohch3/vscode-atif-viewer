import * as vscode from 'vscode';
import { AtifEditorProvider } from './atifEditorProvider';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(AtifEditorProvider.register(context));

  context.subscriptions.push(
    vscode.commands.registerCommand('atif-viewer.open', async () => {
      await vscode.commands.executeCommand(
        'reopenActiveEditorWith',
        AtifEditorProvider.viewType
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('atif-viewer.showSource', async () => {
      await vscode.commands.executeCommand('reopenActiveEditorWith', 'default');
    })
  );
}

export function deactivate(): void {
  // No persistent resources to clean up.
}
