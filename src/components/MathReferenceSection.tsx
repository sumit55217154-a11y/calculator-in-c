import React from 'react';
import type { AngleMode } from '../types';

interface ReferenceRow {
  category: string;
  syntax: string;
  cImplementation: string;
  domain: string;
  exampleExpr: string;
  exampleMode: AngleMode;
}

const REFERENCE_ROWS: ReferenceRow[] = [
  {
    category: 'Trigonometry',
    syntax: 'sin(x), cos(x), tan(x)',
    cImplementation: 'sin(), cos(), tan() in <math.h>',
    domain: 'Respects DEG/RAD; cos(r) != 0 for tan',
    exampleExpr: 'sin(30) + cos(60)',
    exampleMode: 'DEG',
  },
  {
    category: 'Inverse Trig',
    syntax: 'asin(x), acos(x), atan(x)',
    cImplementation: 'asin(), acos(), atan() in <math.h>',
    domain: 'x in [-1, 1] for asin/acos',
    exampleExpr: 'asin(0.5) * 2',
    exampleMode: 'DEG',
  },
  {
    category: 'Hyperbolic',
    syntax: 'sinh(x), cosh(x), tanh(x)',
    cImplementation: 'sinh(), cosh(), tanh() in <math.h>',
    domain: 'Real numbers; acosh(x >= 1)',
    exampleExpr: 'cosh(0) + sinh(1)',
    exampleMode: 'RAD',
  },
  {
    category: 'Logarithms',
    syntax: 'ln(x), log10(x), log2(x), logbase(b, x)',
    cImplementation: 'log(), log10(), log2() in <math.h>',
    domain: 'x > 0; base b > 0 and b != 1',
    exampleExpr: 'log10(1000) + log2(64)',
    exampleMode: 'DEG',
  },
  {
    category: 'Powers & Roots',
    syntax: 'x^y, pow(x, y), sqrt(x), cbrt(x), root(n, x)',
    cImplementation: 'pow(), sqrt(), cbrt() in <math.h>',
    domain: 'x >= 0 for even roots',
    exampleExpr: 'sqrt(144) + cbrt(27) + 2^5',
    exampleMode: 'DEG',
  },
  {
    category: 'Combinatorics',
    syntax: 'n!, fact(n), nCr(n, r), nPr(n, r)',
    cImplementation: 'Custom iterative double accumulator',
    domain: 'Non-negative integers 0 <= r <= n <= 170',
    exampleExpr: 'nCr(10, 3) + 5!',
    exampleMode: 'DEG',
  },
  {
    category: 'Constants & Modulo',
    syntax: 'pi, e, phi, ans, a % b, mod(a, b)',
    cImplementation: 'M_PI, M_E, GOLDEN_RATIO, fmod()',
    domain: 'Divisor b != 0 for modulo',
    exampleExpr: 'round(2 * pi * 10)',
    exampleMode: 'RAD',
  },
];

interface MathReferenceSectionProps {
  onTryExample: (expr: string, mode: AngleMode) => void;
}

export const MathReferenceSection: React.FC<MathReferenceSectionProps> = ({
  onTryExample,
}) => {
  return (
    <section
      id="reference"
      className="mt-8 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100 tracking-tight">
            03. C11 Math Implementation Reference
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Mapping between parser expressions and C standard library functions in scientific_calculator.c
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400">
          Parser: Recursive Descent · Link flag: -lm
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0B0F1A] text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-5 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Supported Syntax</th>
              <th className="py-3 px-4 font-medium">C Function</th>
              <th className="py-3 px-4 font-medium">Domain Constraints</th>
              <th className="py-3 px-5 font-medium text-right">Example</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs">
            {REFERENCE_ROWS.map((row) => (
              <tr key={row.category} className="hover:bg-slate-900/50 transition-colors">
                <td className="py-3 px-5 font-medium text-slate-200 whitespace-nowrap">
                  {row.category}
                </td>
                <td className="py-3 px-4 font-mono text-cyan-300 whitespace-nowrap">
                  {row.syntax}
                </td>
                <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                  {row.cImplementation}
                </td>
                <td className="py-3 px-4 text-slate-400">
                  {row.domain}
                </td>
                <td className="py-3 px-5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onTryExample(row.exampleExpr, row.exampleMode)}
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-slate-700 bg-[#0D1320] hover:border-cyan-500/60 hover:text-cyan-300 font-mono text-xs text-slate-200 transition-colors cursor-pointer"
                  >
                    <span>{row.exampleExpr}</span>
                    <span className="text-cyan-400">→</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
