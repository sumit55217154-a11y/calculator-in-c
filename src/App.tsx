/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { ScientificCalculator } from './components/ScientificCalculator';
import { CSourceEditor } from './components/CSourceEditor';
import { CTerminalRunner } from './components/CTerminalRunner';
import { CalculationHistory } from './components/CalculationHistory';
import { MathReferenceSection } from './components/MathReferenceSection';
import type {
  AngleMode,
  CompileResult,
  EvalResponse,
  HistoryEntry,
  WorkspaceTab,
} from './types';

export default function App() {
  const [expression, setExpression] = useState<string>('sin(30) + sqrt(144) + nCr(5, 2)');
  const [result, setResult] = useState<string>('22.5');
  const [error, setError] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [lastAns, setLastAns] = useState<number>(22.5);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('source');
  const [sourceCode, setSourceCode] = useState<string>('');
  const [gccVersion, setGccVersion] = useState<string>('gcc');
  const [isCustomBinary, setIsCustomBinary] = useState<boolean>(false);
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/c/source')
      .then((res) => res.json())
      .then((data: {
        source?: string;
        gccVersion?: string;
        isCustom?: boolean;
      }) => {
        if (!active) return;
        if (typeof data.source === 'string') setSourceCode(data.source);
        if (typeof data.gccVersion === 'string') setGccVersion(data.gccVersion);
        if (typeof data.isCustom === 'boolean') setIsCustomBinary(data.isCustom);
      })
      .catch(() => {
        // Initial load error handled gracefully via empty state
      });
    return () => {
      active = false;
    };
  }, []);

  const handleEvaluate = useCallback(
    async (exprOverride?: string, modeOverride?: AngleMode) => {
      const targetExpr = (exprOverride ?? expression).trim();
      const targetMode = modeOverride ?? angleMode;

      if (!targetExpr) {
        setError('Enter an expression to evaluate');
        return;
      }

      setIsEvaluating(true);
      setError(null);

      try {
        const res = await fetch('/api/c/eval', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            expression: targetExpr,
            angleMode: targetMode,
            lastAns,
          }),
        });

        const data = (await res.json()) as EvalResponse;
        setLastDurationMs(data.durationMs ?? null);
        if (typeof data.isCustom === 'boolean') {
          setIsCustomBinary(data.isCustom);
        }

        if (!data.ok || typeof data.result !== 'string') {
          setError(data.error || 'Evaluation failed in C binary');
          return;
        }

        setResult(data.result);
        if (typeof data.numericValue === 'number' && Number.isFinite(data.numericValue)) {
          setLastAns(data.numericValue);
        }

        const entry: HistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          expression: targetExpr,
          result: data.result,
          angleMode: targetMode,
          durationMs: data.durationMs ?? 0,
          timestamp: new Date().toLocaleTimeString(),
          isCustomBinary: Boolean(data.isCustom),
        };
        setHistory((prev) => [entry, ...prev].slice(0, 100));
      } catch (err) {
        setError((err as Error).message || 'Network error reaching C evaluator');
      } finally {
        setIsEvaluating(false);
      }
    },
    [expression, angleMode, lastAns],
  );

  const handleClearAll = useCallback(() => {
    setExpression('');
    setResult('0');
    setError(null);
  }, []);

  const handleCompile = async () => {
    setIsCompiling(true);
    try {
      const res = await fetch('/api/c/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: sourceCode }),
      });
      const data = (await res.json()) as CompileResult;
      setCompileResult(data);
      if (typeof data.isCustom === 'boolean') {
        setIsCustomBinary(data.isCustom);
      }
    } catch (err) {
      setCompileResult({
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr: (err as Error).message,
        command: 'gcc -std=c11 -O2 -Wall -Wextra scientific_calculator.c -o scientific_calculator -lm',
        durationMs: 0,
        isCustom: isCustomBinary,
      });
    } finally {
      setIsCompiling(false);
    }
  };

  const handleResetDefault = async () => {
    setIsCompiling(true);
    try {
      const res = await fetch('/api/c/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: true }),
      });
      const data = (await res.json()) as CompileResult & { source?: string };
      if (typeof data.source === 'string') {
        setSourceCode(data.source);
      }
      setCompileResult(data);
      setIsCustomBinary(false);
    } finally {
      setIsCompiling(false);
    }
  };

  const handleDownloadSource = () => {
    const content = sourceCode || '// scientific_calculator.c';
    const blob = new Blob([content], { type: 'text/x-csrc;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'scientific_calculator.c';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const navigateToSection = (sectionId: string, tab?: WorkspaceTab) => {
    if (tab) {
      setActiveTab(tab);
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E17] text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-800 bg-[#0B0E17]">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#calculator"
            className="text-lg font-display font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
          >
            CalcLab C
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <button
              type="button"
              onClick={() => navigateToSection('calculator')}
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Calculator
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('workbench', 'source')}
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              C Source &amp; GCC
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('workbench', 'cli')}
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Interactive CLI
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('reference')}
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Math Reference
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadSource}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download .c
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8">
        {/* Title & Clean Unboxed Technical Metadata */}
        <div className="mb-6 flex flex-col gap-2">
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-50 text-balance max-w-2xl">
            Scientific Calculator in C
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
            <span>Standard C11</span>
            <span aria-hidden="true">·</span>
            <span>&lt;math.h&gt; recursive-descent parser</span>
            <span aria-hidden="true">·</span>
            <span>Live GCC compilation &amp; execution</span>
            <span aria-hidden="true">·</span>
            <span>Menu CLI &amp; keypad</span>
          </div>
        </div>

        {/* Asymmetric Split Console */}
        <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 items-stretch">
          <ScientificCalculator
            expression={expression}
            setExpression={setExpression}
            result={result}
            error={error}
            angleMode={angleMode}
            onToggleAngleMode={() =>
              setAngleMode((prev) => (prev === 'DEG' ? 'RAD' : 'DEG'))
            }
            lastAns={lastAns}
            lastDurationMs={lastDurationMs}
            isEvaluating={isEvaluating}
            isCustomBinary={isCustomBinary}
            onEvaluate={(exprOverride) => void handleEvaluate(exprOverride)}
            onClearAll={handleClearAll}
          />

          <section
            id="workbench"
            aria-label="C Compiler and Runtime Workbench"
            className="bg-[#111827] border border-slate-800 rounded-lg flex flex-col overflow-hidden min-w-0"
          >
            {/* Segmented Tab Bar */}
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-100 tracking-tight">
                02. C Source &amp; Runtime Workbench
              </h2>

              <div
                role="tablist"
                aria-label="C Workbench Views"
                className="flex items-center gap-1 p-1 bg-[#0B0E17] border border-slate-800 rounded-md"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'source'}
                  onClick={() => setActiveTab('source')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'source'
                      ? 'bg-[#182235] text-cyan-300 border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  C Source &amp; GCC
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'cli'}
                  onClick={() => setActiveTab('cli')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'cli'
                      ? 'bg-[#182235] text-cyan-300 border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Interactive C CLI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'history'}
                  onClick={() => setActiveTab('history')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'history'
                      ? 'bg-[#182235] text-cyan-300 border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Calculation Tape ({history.length})
                </button>
              </div>
            </div>

            {/* Active Tab Viewport */}
            <div className="flex-1 flex flex-col min-h-0">
              {activeTab === 'source' && (
                <CSourceEditor
                  source={sourceCode}
                  onChangeSource={setSourceCode}
                  gccVersion={gccVersion}
                  isCustomBinary={isCustomBinary}
                  isCompiling={isCompiling}
                  compileResult={compileResult}
                  onCompile={() => void handleCompile()}
                  onResetDefault={() => void handleResetDefault()}
                />
              )}
              {activeTab === 'cli' && (
                <CTerminalRunner
                  isActive={activeTab === 'cli'}
                  isCustomBinary={isCustomBinary}
                />
              )}
              {activeTab === 'history' && (
                <CalculationHistory
                  entries={history}
                  onRecall={(entry) => {
                    setExpression(entry.expression);
                    setAngleMode(entry.angleMode);
                    setResult(entry.result);
                    setError(null);
                  }}
                  onClearHistory={() => setHistory([])}
                />
              )}
            </div>
          </section>
        </div>

        <MathReferenceSection
          onTryExample={(expr, mode) => {
            setExpression(expr);
            setAngleMode(mode);
            void handleEvaluate(expr, mode);
            navigateToSection('calculator');
          }}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 mt-12">
        <div className="max-w-[1440px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>CalcLab C · Standard C11 Scientific Calculator</span>
          <button
            type="button"
            onClick={handleDownloadSource}
            className="text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            Export scientific_calculator.c
          </button>
        </div>
      </footer>
    </div>
  );
}
