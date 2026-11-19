"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";

export interface CodeEditorProps {
  value: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlightLine(line: string): string {
  return escapeHtml(line)
    .replace(/(&lt;\?php)/g, '<span class="t-tag">$1</span>')
    .replace(/(\/\/.*|#.*)$/g, '<span class="t-comment">$1</span>')
    .replace(/('[^']*'|"[^"]*")/g, '<span class="t-string">$1</span>')
    .replace(/(\$[A-Za-z_]\w*)/g, '<span class="t-var">$1</span>')
    .replace(/\b(function|return|foreach|if|else|echo|array|int|string|bool|float|final|class|public|readonly|match|as)\b/g, '<span class="t-keyword">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="t-number">$1</span>');
}

/** Fallback при недоступности Monaco (§14.7): textarea + regex-подсветка. */
function FallbackEditor({ value, onChange, onSubmit }: CodeEditorProps) {
  return (
    <div className="fallback-editor">
      <pre className="fallback-highlight" aria-hidden="true">{value.split("\n").map((line, index) => (
        <span key={index} dangerouslySetInnerHTML={{ __html: `${highlightLine(line) || " "}\n` }} />
      ))}</pre>
      <textarea
        className="fallback-input"
        value={value}
        spellCheck={false}
        aria-label="Редактор PHP-кода"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            onSubmit();
          }
        }}
      />
    </div>
  );
}

const MonacoEditor = dynamic<CodeEditorProps>(async () => {
  try {
    const module = await import("@monaco-editor/react");
    const Editor = module.default;
    return function Wrapped({ value, onChange, onSubmit }: CodeEditorProps) {
      const submitRef = useRef(onSubmit);
      submitRef.current = onSubmit;

      return (
        <Editor
          height="100%"
          defaultLanguage="php"
          value={value}
          theme="php-ex"
          beforeMount={(monaco) => {
            monaco.editor.defineTheme("php-ex", {
              base: "vs-dark",
              inherit: true,
              rules: [
                { token: "comment", foreground: "6B7394", fontStyle: "italic" },
                { token: "string", foreground: "9BE830" },
                { token: "variable", foreground: "3EE0FF" },
                { token: "keyword", foreground: "E86BFF" },
                { token: "number", foreground: "FF9E64" },
                { token: "predefined", foreground: "82AAFF" },
                { token: "tag", foreground: "FFB224" },
              ],
              colors: {
                "editor.background": "#0A0D1F",
                "editor.foreground": "#EEF0FB",
                "editorLineNumber.foreground": "#7C84AD",
                "editorCursor.foreground": "#3EE0FF",
                "editor.selectionBackground": "#20264D",
              },
            });
          }}
          onMount={(editor, monaco) => {
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => submitRef.current());
            // Tab внутри редактора не ловушка: Ctrl+M переключает tab-focus mode,
            // после чего Tab переводит фокус на кнопки ниже.
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyM, () => {
              editor.trigger("keyboard", "editor.action.toggleTabFocusMode", null);
            });
          }}
          onChange={(next) => onChange(next ?? "")}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineHeight: 21,
            tabSize: 2,
            insertSpaces: true,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            padding: { top: 12 },
            renderLineHighlight: "none",
          }}
        />
      );
    };
  } catch {
    return FallbackEditor;
  }
}, {
  ssr: false,
  loading: () => <div className="editor-loading mono">редактор загружается…</div>,
});

export function CodeEditor(props: CodeEditorProps) {
  return <MonacoEditor {...props} />;
}
