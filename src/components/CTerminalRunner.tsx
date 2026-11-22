import React, { useEffect, useRef, useState } from 'react';
import { CornerDownLeft, RotateCcw } from 'lucide-react';

interface CTerminalRunnerProps {
  isActive: boolean;
  isCustomBinary: boolean;
}

export const CTerminalRunner: React.FC<CTerminalRunnerProps> = ({
  isActive,
  isCustomBinary,
}) => {
  const [stdinLines, setStdinLines] = useState<string[]>([]);
  const [terminalOutput, setTerminalOutput] = useState<string>('');
  const [commandInput, setCommandInput] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const outputRef = useRef<HTMLPreElement>(null);

  const executeSession = async (lines: string[]) => {
    setIsRunning(true);
    try {
      const response = await fetch('/api/c/cli', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines }),
      });
      const data = (await response.json()) as {
        ok: boolean;
        output: string;
        durationMs: number;
      };
      setTerminalOutput(data.output || '');
      setLastDurationMs(data.durationMs ?? null);
    } catch (err) {
      setTerminalOutput(`Error running binary: ${(err as Error).message}`);
    } finally {
      setIsRunning(false);
    }
  };

  useEffect(() => {
    if (isActive && terminalOutput === '') {
      void executeSession([]);
    }
  }, [isActive, terminalOutput]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [terminalOutput]);

  const handleSubmitLine = (e: React.FormEvent) => {
    e.preventDefault();
    const val = commandInput.trim();
    if (!val) return;
    const nextLines = [...stdinLines, val];
    setStdinLines(nextLines);
    setCommandInput('');
    void executeSession(nextLines);
  };

  const handleRunDemo = (demoLines: string[]) => {
    setStdinLines(demoLines);
    void executeSession(demoLines);
  };

  const handleRestart = () => {
    setStdinLines([]);
    void executeSession([]);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0E1422]">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <span className="text-slate-200 font-medium">./scientific_calculator --interactive</span>
          <span aria-hidden="true">·</span>
          <span>{isCustomBinary ? 'Custom binary' : 'Standard binary'}</span>
          {lastDurationMs !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{lastDurationMs.toFixed(1)} ms</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleRunDemo(['2', 'sin', '30'])}
            className="px-2.5 py-1 rounded border border-slate-700 bg-[#111827] text-xs font-mono text-slate-300 hover:bg-slate-800 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            Demo: sin(30)
          </button>
          <button
            type="button"
            onClick={() => handleRunDemo(['6', 'nCr', '10 3'])}
            className="px-2.5 py-1 rounded border border-slate-700 bg-[#111827] text-xs font-mono text-slate-300 hover:bg-slate-800 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            Demo: nCr(10,3)
          </button>
          <button
            type="button"
            onClick={() => handleRunDemo(['7', 'sqrt(144) + log10(1000)'])}
            className="px-2.5 py-1 rounded border border-slate-700 bg-[#111827] text-xs font-mono text-slate-300 hover:bg-slate-800 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            Demo: Expression
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-[#111827] text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Restart
          </button>
        </div>
      </div>

      {/* Stdin Transcript Strip */}
      {stdinLines.length > 0 && (
        <div className="px-4 py-2 border-b border-slate-800 bg-[#090D16] flex items-center gap-2 overflow-x-auto text-xs font-mono text-slate-400">
          <span className="shrink-0 text-slate-500">stdin:</span>
          <span className="text-cyan-300 whitespace-nowrap">
            {stdinLines.join('  →  ')}
          </span>
        </div>
      )}

      {/* Terminal Output */}
      <pre
        ref={outputRef}
        className="flex-1 min-h-[410px] max-h-[540px] overflow-auto p-4 bg-[#070A11] text-slate-200 font-mono text-xs leading-relaxed whitespace-pre-wrap calclab-scroll"
      >
        {terminalOutput || 'Starting C interactive process...'}
      </pre>

      {/* Input Prompt */}
      <form
        onSubmit={handleSubmitLine}
        className="flex items-center gap-2 px-4 py-3 border-t border-slate-800 bg-[#0E1422]"
      >
        <label htmlFor="cli-stdin-input" className="text-xs font-mono text-cyan-400 shrink-0">
          stdin &gt;
        </label>
        <input
          id="cli-stdin-input"
          type="text"
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          placeholder="Type menu option (1-8, 0) or value and press Enter"
          autoComplete="off"
          spellCheck={false}
          className="flex-1 min-w-0 bg-[#070A11] border border-slate-800 rounded-md px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={isRunning || !commandInput.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
        >
          <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Send
        </button>
      </form>
    </div>
  );
};
