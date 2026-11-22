import React, { useEffect, useRef, useState } from 'react';
import { Delete, RotateCcw } from 'lucide-react';
import type { AngleMode } from '../types';

interface ScientificCalculatorProps {
  expression: string;
  setExpression: React.Dispatch<React.SetStateAction<string>>;
  result: string;
  error: string | null;
  angleMode: AngleMode;
  onToggleAngleMode: () => void;
  lastAns: number;
  lastDurationMs: number | null;
  isEvaluating: boolean;
  isCustomBinary: boolean;
  onEvaluate: (exprOverride?: string) => void;
  onClearAll: () => void;
}

export const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  expression,
  setExpression,
  result,
  error,
  angleMode,
  onToggleAngleMode,
  lastAns,
  lastDurationMs,
  isEvaluating,
  isCustomBinary,
  onEvaluate,
  onClearAll,
}) => {
  const [secondMode, setSecondMode] = useState(false);
  const [memory, setMemory] = useState<number>(0);
  const [hasMemory, setHasMemory] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const insertToken = (token: string, moveCursorInsideParens = false) => {
    const input = inputRef.current;
    if (!input) {
      setExpression((prev) => prev + token);
      return;
    }

    const start = input.selectionStart ?? expression.length;
    const end = input.selectionEnd ?? expression.length;
    const nextValue = expression.slice(0, start) + token + expression.slice(end);
    setExpression(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      const offset = moveCursorInsideParens && token.endsWith('()')
        ? start + token.length - 1
        : start + token.length;
      input.setSelectionRange(offset, offset);
    });
  };

  const handleBackspace = () => {
    const input = inputRef.current;
    if (!input) {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    const start = input.selectionStart ?? expression.length;
    const end = input.selectionEnd ?? expression.length;
    if (start !== end) {
      const nextValue = expression.slice(0, start) + expression.slice(end);
      setExpression(nextValue);
      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(start, start);
      });
    } else if (start > 0) {
      const nextValue = expression.slice(0, start - 1) + expression.slice(start);
      setExpression(nextValue);
      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(start - 1, start - 1);
      });
    }
  };

  const handleNegate = () => {
    setExpression((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return '-';
      if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
        return trimmed.slice(2, -1);
      }
      return `-(${trimmed})`;
    });
  };

  const handleMemoryOp = (op: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') => {
    const currentNumeric = Number(result);
    const validNum = Number.isFinite(currentNumeric) ? currentNumeric : lastAns;

    if (op === 'MC') {
      setMemory(0);
      setHasMemory(false);
    } else if (op === 'MR') {
      insertToken(String(memory));
    } else if (op === 'M+') {
      setMemory((prev) => prev + validNum);
      setHasMemory(true);
    } else if (op === 'M-') {
      setMemory((prev) => prev - validNum);
      setHasMemory(true);
    } else if (op === 'MS') {
      setMemory(validNum);
      setHasMemory(true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'textarea' || (activeTag === 'input' && document.activeElement !== inputRef.current)) {
        return;
      }
      if (e.key === 'Enter' && document.activeElement === inputRef.current) {
        e.preventDefault();
        onEvaluate();
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        e.preventDefault();
        onClearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEvaluate, onClearAll]);

  const keyBase =
    'flex items-center justify-center h-11 rounded-md border text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 active:translate-y-[0.5px] whitespace-nowrap select-none cursor-pointer';
  const sciKey = `${keyBase} bg-[#0F1624] border-slate-800 text-slate-200 hover:bg-slate-800/80 hover:border-slate-700 font-mono text-xs`;
  const numKey = `${keyBase} bg-[#161F31] border-slate-700/80 text-slate-50 hover:bg-slate-800 hover:border-slate-600 font-mono tabular-nums text-base font-semibold`;
  const opKey = `${keyBase} bg-[#131C2E] border-slate-700/80 text-cyan-300 hover:bg-cyan-950/50 hover:border-cyan-800 font-mono text-base`;
  const memKey =
    'flex items-center justify-center h-9 rounded border border-slate-800 bg-[#0D1320] text-xs font-mono text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap cursor-pointer';

  return (
    <section
      id="calculator"
      aria-label="Scientific Calculator"
      className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col gap-4"
    >
      {/* Instrument Header Line */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100 tracking-tight">
            01. Scientific Keypad
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            IEEE-754 double · {isCustomBinary ? 'Custom compiled binary' : 'Standard C11 binary'}
          </p>
        </div>
        <div className="flex items-center gap-1 p-0.5 bg-[#0B0E17] border border-slate-800 rounded-md shrink-0">
          <button
            type="button"
            onClick={() => angleMode !== 'DEG' && onToggleAngleMode()}
            className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              angleMode === 'DEG'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            DEG
          </button>
          <button
            type="button"
            onClick={() => angleMode !== 'RAD' && onToggleAngleMode()}
            className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              angleMode === 'RAD'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            RAD
          </button>
        </div>
      </div>

      {/* Monochromatic Instrument Display */}
      <div className="bg-[#070A11] border border-slate-800 rounded-md p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
          <div className="flex items-center gap-3">
            <span className={angleMode === 'DEG' ? 'text-cyan-400' : 'text-amber-400'}>
              {angleMode}
            </span>
            {secondMode && <span className="text-amber-400">2ND</span>}
            {hasMemory && <span className="text-cyan-300">M={memory}</span>}
          </div>
          <span>
            {isEvaluating
              ? 'Evaluating in C...'
              : lastDurationMs !== null
                ? `C exec: ${lastDurationMs.toFixed(2)} ms`
                : 'Ready'}
          </span>
        </div>

        <input
          ref={inputRef}
          type="text"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          placeholder="Enter expression, e.g. sin(30) + sqrt(144)"
          aria-label="Mathematical expression input"
          spellCheck={false}
          autoComplete="off"
          className="w-full bg-transparent text-right font-mono text-sm sm:text-base text-slate-300 placeholder:text-slate-600 focus:outline-none border-b border-slate-800/80 pb-2"
        />

        <div className="min-h-[44px] flex items-end justify-between gap-3 pt-1">
          <span className="text-xs font-mono text-slate-500 shrink-0 pb-1">
            ANS {Number.isFinite(lastAns) ? lastAns : 0}
          </span>
          {error ? (
            <div
              role="alert"
              className="text-right font-mono text-sm text-rose-400 break-words"
            >
              ✖ {error}
            </div>
          ) : (
            <output
              aria-live="polite"
              className="text-right font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-50 tracking-tight break-all"
            >
              {result || '0'}
            </output>
          )}
        </div>
      </div>

      {/* Memory Strip */}
      <div className="grid grid-cols-6 gap-1.5">
        <button type="button" onClick={() => handleMemoryOp('MC')} className={memKey} title="Memory Clear">
          MC
        </button>
        <button type="button" onClick={() => handleMemoryOp('MR')} className={memKey} title="Memory Recall">
          MR
        </button>
        <button type="button" onClick={() => handleMemoryOp('M+')} className={memKey} title="Memory Add">
          M+
        </button>
        <button type="button" onClick={() => handleMemoryOp('M-')} className={memKey} title="Memory Subtract">
          M-
        </button>
        <button type="button" onClick={() => handleMemoryOp('MS')} className={memKey} title="Memory Store">
          MS
        </button>
        <button
          type="button"
          onClick={() => insertToken('ans')}
          className={memKey}
          title="Insert last answer (ans)"
        >
          ANS
        </button>
      </div>

      {/* 5-Column Scientific & Numeric Keypad */}
      <div className="grid grid-cols-5 gap-2">
        {/* Row 1 */}
        <button
          type="button"
          onClick={() => setSecondMode((prev) => !prev)}
          aria-pressed={secondMode}
          className={`${keyBase} text-xs font-mono ${
            secondMode
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
              : 'bg-[#0F1624] border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          2nd
        </button>
        <button type="button" onClick={() => insertToken('pi')} className={sciKey} title="Pi constant (3.14159...)">
          π
        </button>
        <button type="button" onClick={() => insertToken('e')} className={sciKey} title="Euler's number (2.71828...)">
          e
        </button>
        <button
          type="button"
          onClick={onClearAll}
          className={`${keyBase} bg-[#18141E] border-rose-900/50 text-rose-300 hover:bg-rose-950/50 text-xs font-mono gap-1`}
          title="Clear expression and display"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          AC
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Backspace"
          className={`${keyBase} bg-[#0F1624] border-slate-800 text-slate-200 hover:bg-slate-800`}
        >
          <Delete className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Row 2: Trig & Logs */}
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'asin()' : 'sin()', true)}
          className={sciKey}
        >
          {secondMode ? 'asin' : 'sin'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'acos()' : 'cos()', true)}
          className={sciKey}
        >
          {secondMode ? 'acos' : 'cos'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'atan()' : 'tan()', true)}
          className={sciKey}
        >
          {secondMode ? 'atan' : 'tan'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'exp()' : 'ln()', true)}
          className={sciKey}
        >
          {secondMode ? 'eˣ' : 'ln'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'pow10()' : 'log10()', true)}
          className={sciKey}
        >
          {secondMode ? '10ˣ' : 'log10'}
        </button>

        {/* Row 3: Hyperbolic & Log2 */}
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'asinh()' : 'sinh()', true)}
          className={sciKey}
        >
          {secondMode ? 'asinh' : 'sinh'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'acosh()' : 'cosh()', true)}
          className={sciKey}
        >
          {secondMode ? 'acosh' : 'cosh'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'atanh()' : 'tanh()', true)}
          className={sciKey}
        >
          {secondMode ? 'atanh' : 'tanh'}
        </button>
        <button
          type="button"
          onClick={() => insertToken('log2()', true)}
          className={sciKey}
        >
          log2
        </button>
        <button
          type="button"
          onClick={() => insertToken('exp()', true)}
          className={sciKey}
        >
          exp
        </button>

        {/* Row 4: Powers & Roots */}
        <button
          type="button"
          onClick={() => insertToken(secondMode ? '^3' : '^2')}
          className={sciKey}
        >
          {secondMode ? 'x³' : 'x²'}
        </button>
        <button
          type="button"
          onClick={() => insertToken(secondMode ? 'cbrt()' : 'sqrt()', true)}
          className={sciKey}
        >
          {secondMode ? '∛x' : '√x'}
        </button>
        <button type="button" onClick={() => insertToken('^')} className={sciKey}>
          xʸ
        </button>
        <button type="button" onClick={() => insertToken('!')} className={sciKey}>
          n!
        </button>
        <button type="button" onClick={() => insertToken('1/(')} className={sciKey}>
          1/x
        </button>

        {/* Row 5: Combinatorics & Grouping */}
        <button
          type="button"
          onClick={() => insertToken('nCr()', true)}
          className={sciKey}
          title="Combinations nCr(n, r)"
        >
          nCr
        </button>
        <button
          type="button"
          onClick={() => insertToken('nPr()', true)}
          className={sciKey}
          title="Permutations nPr(n, r)"
        >
          nPr
        </button>
        <button type="button" onClick={() => insertToken('%')} className={sciKey} title="Floating-point modulo (fmod)">
          mod
        </button>
        <button type="button" onClick={() => insertToken('(')} className={sciKey}>
          (
        </button>
        <button type="button" onClick={() => insertToken(')')} className={sciKey}>
          )
        </button>

        {/* Row 6 */}
        <button type="button" onClick={() => insertToken('7')} className={numKey}>
          7
        </button>
        <button type="button" onClick={() => insertToken('8')} className={numKey}>
          8
        </button>
        <button type="button" onClick={() => insertToken('9')} className={numKey}>
          9
        </button>
        <button type="button" onClick={() => insertToken('/')} className={opKey} aria-label="Divide">
          ÷
        </button>
        <button
          type="button"
          onClick={() => insertToken('abs()', true)}
          className={sciKey}
          title="Absolute value"
        >
          |x|
        </button>

        {/* Row 7 */}
        <button type="button" onClick={() => insertToken('4')} className={numKey}>
          4
        </button>
        <button type="button" onClick={() => insertToken('5')} className={numKey}>
          5
        </button>
        <button type="button" onClick={() => insertToken('6')} className={numKey}>
          6
        </button>
        <button type="button" onClick={() => insertToken('*')} className={opKey} aria-label="Multiply">
          ×
        </button>
        <button
          type="button"
          onClick={() => insertToken('phi')}
          className={sciKey}
          title="Golden ratio (1.61803...)"
        >
          φ
        </button>

        {/* Row 8 */}
        <button type="button" onClick={() => insertToken('1')} className={numKey}>
          1
        </button>
        <button type="button" onClick={() => insertToken('2')} className={numKey}>
          2
        </button>
        <button type="button" onClick={() => insertToken('3')} className={numKey}>
          3
        </button>
        <button type="button" onClick={() => insertToken('-')} className={opKey} aria-label="Subtract">
          −
        </button>
        <button
          type="button"
          onClick={() => insertToken(', ')}
          className={sciKey}
          title="Argument separator for two-argument functions like nCr(n, r)"
        >
          ,
        </button>

        {/* Row 9 */}
        <button type="button" onClick={handleNegate} className={numKey} title="Toggle sign">
          ±
        </button>
        <button type="button" onClick={() => insertToken('0')} className={numKey}>
          0
        </button>
        <button type="button" onClick={() => insertToken('.')} className={numKey}>
          .
        </button>
        <button type="button" onClick={() => insertToken('+')} className={opKey} aria-label="Add">
          +
        </button>
        <button
          type="button"
          onClick={() => onEvaluate()}
          disabled={isEvaluating}
          className={`${keyBase} bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-400 font-mono text-lg font-bold disabled:opacity-60`}
          aria-label="Evaluate expression in C"
        >
          =
        </button>
      </div>
    </section>
  );
};
