import React, { useMemo, useState } from 'react';
import { Check, Copy, Play, RotateCcw } from 'lucide-react';
import type { CompileResult } from '../types';

interface CSourceEditorProps {
  source: string;
  onChangeSource: (next: string) => void;
  gccVersion: string;
  isCustomBinary: boolean;
  isCompiling: boolean;
  compileResult: CompileResult | null;
  onCompile: () => void;
  onResetDefault: () => void;
}

export const CSourceEditor: React.FC<CSourceEditorProps> = ({
  source,
  onChangeSource,
  gccVersion,
  isCustomBinary,
  isCompiling,
  compileResult,
  onCompile,
  onResetDefault,
}) => {
  const [copied, setCopied] = useState(false);

  const lineNumbers = useMemo(() => {
    const count = source ? source.split('\n').length : 1;
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [source]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = source.slice(0, start) + '    ' + source.slice(end);
      onChangeSource(next);
      requestAnimationFrame(() => {
        target.selectionStart = start + 4;
        target.selectionEnd = start + 4;
      });
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0E1422]">
        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono min-w-0">
          <span className="text-slate-200 font-medium truncate">scientific_calculator.c</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{gccVersion}</span>
          <span aria-hidden="true">·</span>
          <span className={isCustomBinary ? 'text-amber-400' : 'text-slate-400'}>
            {isCustomBinary ? 'Custom build active' : 'Default build'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#111827] text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onResetDefault}
            disabled={isCompiling}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#111827] text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onCompile}
            disabled={isCompiling}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {isCompiling ? 'Compiling...' : 'Compile with GCC'}
          </button>
        </div>
      </div>

      {/* Compiler Output Bar */}
      {compileResult && (
        <div
          className={`px-4 py-2.5 border-b border-slate-800 font-mono text-xs ${
            compileResult.ok ? 'bg-emerald-950/20 text-emerald-300' : 'bg-rose-950/25 text-rose-300'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {compileResult.ok
                ? `● Compiled cleanly (exit ${compileResult.exitCode})`
                : `✖ Compilation failed (exit ${compileResult.exitCode})`}
            </span>
            <span className="text-slate-400 tabular-nums">
              {compileResult.command} · {compileResult.durationMs.toFixed(1)} ms
            </span>
          </div>
          {compileResult.stderr && (
            <pre className="mt-2 p-2.5 rounded bg-[#070A11] border border-slate-800 text-slate-200 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed">
              {compileResult.stderr}
            </pre>
          )}
        </div>
      )}

      {/* Code Editor Area */}
      <div className="relative flex flex-1 min-h-[460px] max-h-[600px] overflow-auto bg-[#070A11] calclab-scroll">
        <div
          aria-hidden="true"
          className="select-none py-4 px-3 text-right font-mono tabular-nums text-xs leading-6 text-slate-600 bg-[#090D16] border-r border-slate-800/80 shrink-0"
        >
          {lineNumbers.map((num) => (
            <div key={num}>{num}</div>
          ))}
        </div>
        <textarea
          value={source}
          onChange={(e) => onChangeSource(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          aria-label="C11 scientific calculator source code editor"
          className="flex-1 w-full min-w-[600px] p-4 bg-transparent text-slate-200 font-mono text-xs leading-6 resize-none focus:outline-none overflow-hidden"
          rows={lineNumbers.length}
        />
      </div>
    </div>
  );
};
