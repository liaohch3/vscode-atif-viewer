# ATIF Viewer

[![VS Code Marketplace](https://vsmarketplacebadges.dev/version-short/liaohch3.atif-viewer.svg?color=007ACC&label=VS%20Code%20Marketplace)](https://marketplace.visualstudio.com/items?itemName=liaohch3.atif-viewer)
[![Open VSX](https://img.shields.io/open-vsx/v/liaohch3/atif-viewer?label=Open%20VSX&color=a60ee5)](https://open-vsx.org/extension/liaohch3/atif-viewer)
[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](LICENSE)
[![CI](https://github.com/liaohch3/vscode-atif-viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/liaohch3/vscode-atif-viewer/actions/workflows/ci.yml)
[![ATIF](https://img.shields.io/badge/ATIF-v1.0%E2%80%93v2.0-2aa198.svg)](https://atif.harborframework.com/)

[English](README.md) | [简体中文](README.zh-CN.md)

**ATIF Viewer** 是一个 VS Code 扩展，用于将 **Agent Trajectory Interchange Format（ATIF v1.0–v2.0）** 的 `.json` / `.jsonl` 轨迹文件可视化为可交互、可导航的时间线视图。

基于 **TypeScript**、**React 19**、**Vite**、**marked**、**highlight.js** 和 **DOMPurify** 构建。

![ATIF Viewer 浅色主题](docs/screenshots/preview-light.png)

![ATIF Viewer 深色主题](docs/screenshots/preview-dark.png)

## 核心功能

- **全面支持 ATIF v1.0–v1.8 与 v2.0**：
  - 单文件/数组 `.json` 轨迹（支持 ATIF v1.7 内嵌 `subagent_trajectories` 与 ATIF v1.8 `audio` 多模态内容）。
  - ATIF v2.0 合并轨迹 `.atif.jsonl`（支持 `meta`、`session`、`trajectory`、`step`、`compaction`、`approval`、`executor`、`canonical` actions 及 `retry` / `rewind` / `fork` / `compaction` 等分支角色）。
  - ATIF v2.0 流式事件日志 `.atif-e.jsonl`（自动按 `response_id` 折叠、合并 `action` 输出、拆分回退分支，并容错末尾未写完的半行）。
- **Markdown 渲染与代码高亮**：支持在 GFM Markdown（`highlight.js` + `DOMPurify` 安全过滤）与纯文本之间一键切换。
- **请求体 / 结果一键反转义**：包含 `\n`、`\t`、`\"`、`\r\n`、`\uXXXX` 等转义字符的代码块右上角提供反转义按钮，点击即可看到真实换行（单遍正则替换，保留字面 `\\n`），再次点击恢复原始 JSON。
- **每步本地系统时间**：每张步骤卡片显示本地时区时间（同日 `HH:mm:ss`，跨天 `MM-DD HH:mm:ss`，悬停显示完整 `YYYY-MM-DD HH:mm:ss`）以及相对耗时。
- **异常/错误自动识别与高亮**：自动检测结构化错误（`step.error`、`stop_reason`、`action.errored`、非零 `exit_code`、审批 `rejected`/`timeout`）及观测输出中的非零退出码、Timeout、Python `Traceback`、`npm ERR!` 与 JSON 错误标志，支持一键「仅看异常」。
- **快捷导航、批量操作与响应式目录**：
  - 支持全部展开/折叠、按角色（`system`/`user`/`agent`）、工具、Skill 筛选与全文检索。
  - 宽窗格（`≥ 1024px`）右侧固定展示**步骤目录（Outline）**；窄窗格（`< 1024px`）默认收起，点击「目录」以侧边抽屉形式展开，绝不遮挡正文。
- **反向定位源码行号**：点击任意步骤卡片右上角跳转按钮，分屏打开源文件并居中定位到对应步骤的起始行（支持嵌套子智能体）。
- **多模态图片与音频预览**：支持渲染工作区图片（点击弹出全屏 Lightbox 放大查看）、内联 base64 图片以及 ATIF v1.8/v2.0 音频播放。
- **中英文界面切换**：默认跟随 VS Code 显示语言，也可通过设置或工具栏按钮即时切换。
- **严格 CSP 与浅/深色主题**：无 `'unsafe-inline'`、运行时零外部依赖，适配 VS Code 浅色与深色主题。

## 键盘快捷键

| 按键 | 功能 |
| --- | --- |
| `j` / `↓` | 聚焦下一个可见步骤 |
| `k` / `↑` | 聚焦上一个可见步骤 |
| `Enter` / `o` | 展开或折叠当前步骤 |
| `/` | 聚焦搜索框 |
| `Esc` | 关闭抽屉 / 大图预览或取消聚焦 |

## 配置项

| 设置 | 默认值 | 说明 |
| --- | --- | --- |
| `atifViewer.showUtilitySteps` | `true` | 默认显示辅助步骤（`extra.utility: true`）。 |
| `atifViewer.language` | `"auto"` | 界面语言（`"auto"`、`"en"`、`"zh-CN"`）。 |
| `atifViewer.renderMarkdown` | `true` | 默认将消息与推理渲染为 Markdown。 |
| `atifViewer.showOutline` | `true` | 宽窗格（`≥ 1024px`）下默认显示右侧步骤目录。 |
| `atifViewer.allowExternalMedia` | `false` | 是否允许读取工作区或轨迹目录之外的本地媒体文件（最大 10 MB）。 |

## 安装方式

### 从 VS Code Marketplace 安装

前往 **[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=liaohch3.atif-viewer)** 一键安装，或在 VS Code 扩展商店中搜索 **ATIF Viewer**，也可以通过命令行安装：

```bash
code --install-extension liaohch3.atif-viewer
```

### 从 Open VSX Registry 安装（Cursor / Windsurf / VSCodium / Antigravity）

前往 **[Open VSX Registry](https://open-vsx.org/extension/liaohch3/atif-viewer)** 安装，或在编辑器的扩展商店中直接搜索 **ATIF Viewer**。

### 从 GitHub Releases 安装

前往 [Releases](https://github.com/liaohch3/vscode-atif-viewer/releases) 下载 `.vsix` 后执行：

```bash
code --install-extension atif-viewer-1.0.1.vsix
```

安装完成后，打开任意 ATIF `.json` 或 `.jsonl` 文件，点击编辑器右上角的 **ATIF Viewer** 图标（或执行 `ATIF Viewer: Open Trajectory`）。

### 从源码构建

```bash
git clone https://github.com/liaohch3/vscode-atif-viewer.git
cd vscode-atif-viewer
npm ci
npm run typecheck
npm test
npm run build
npm run package
```

## 致谢与演进说明

ATIF Viewer 的创意与基础交互源于 MIT 开源项目 **[ATIF Preview (`waldekmastykarz/vsc-atifviz`)](https://github.com/waldekmastykarz/vsc-atifviz)**（包括核心的 Agent Skills 路径匹配模式）。

在此基础上，本项目采用 **React 19 + TypeScript + Vite** 架构进行了重构与迭代演进，新增了：
- ATIF v1.8 与 v2.0（`.atif.jsonl` / `.atif-e.jsonl`）规范支持
- GFM Markdown 渲染与亮暗双主题代码高亮
- 请求体 / 观测结果一键反转义开关
- 每步本地系统时间展示
- 异常/错误步骤自动识别与一键筛选
- 宽窄屏自适应步骤目录、批量展开/折叠、角色筛选与键盘快捷键
- 精确跳转到 JSON/JSONL 源码行（兼容嵌套子智能体）
- 多模态图片 Lightbox 与音频内联播放
- 中英文双语界面与更严格的 CSP 安全边界

同时感谢 **[Harbor / ATIF 规范](https://atif.harborframework.com/)** 社区推动智能体轨迹格式标准化。

## 许可协议

[MITNC-1.1（MIT + No Capture）](LICENSE) © 2026 liaohch3
