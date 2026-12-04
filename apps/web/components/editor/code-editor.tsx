"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { phpExMonacoTheme } from "@/lib/editor-theme";

export interface CodeEditorProps {
  value: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
  fontSize?: number;
  wordWrap?: boolean;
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
function FallbackEditor({ value, onChange, onSubmit, fontSize = 13, wordWrap = false }: CodeEditorProps) {
  return (
    <div className="fallback-editor">
      <pre className="fallback-highlight" aria-hidden="true" style={{ fontSize, whiteSpace: wordWrap ? "pre-wrap" : "pre" }}>{value.split("\n").map((line, index) => (
        <span key={index} dangerouslySetInnerHTML={{ __html: `${highlightLine(line) || " "}\n` }} />
      ))}</pre>
      <textarea
        className="fallback-input"
        value={value}
        spellCheck={false}
        style={{ fontSize, whiteSpace: wordWrap ? "pre-wrap" : "pre" }}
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
    return function Wrapped({ value, onChange, onSubmit, fontSize = 13, wordWrap = false }: CodeEditorProps) {
      const submitRef = useRef(onSubmit);
      submitRef.current = onSubmit;

      return (
        <Editor
          height="100%"
          defaultLanguage="php"
          value={value}
          theme="php-ex"
          beforeMount={(monaco) => {
            monaco.editor.defineTheme("php-ex", phpExMonacoTheme());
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
            fontSize,
            lineHeight: Math.round(fontSize * 1.6),
            wordWrap: wordWrap ? "on" : "off",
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
