import React from 'react';
import { Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types';

interface CalculationHistoryProps {
  entries: HistoryEntry[];
  onRecall: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

export const CalculationHistory: React.FC<CalculationHistoryProps> = ({
  entries,
  onRecall,
  onClearHistory,
}) => {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0E1422]">
        <div className="text-xs text-slate-400 font-mono">
          {entries.length} {entries.length === 1 ? 'evaluation' : 'evaluations'} recorded
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#111827] text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-rose-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Tape
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="flex-1 min-h-[460px] flex flex-col items-center justify-center p-8 text-center bg-[#070A11]">
          <p className="text-sm font-medium text-slate-200">
            No calculations recorded yet
          </p>
          <p className="text-xs text-slate-400 mt-1.5 max-w-sm">
            Evaluate any expression on the scientific keypad to inspect C binary results, execution time, and angle mode here.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-[460px] max-h-[600px] overflow-auto bg-[#070A11] calclab-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400 bg-[#0B0F1A]">
                <th className="py-2.5 px-4 font-medium">Expression</th>
                <th className="py-2.5 px-3 font-medium">Mode</th>
                <th className="py-2.5 px-4 font-medium text-right">C Result</th>
                <th className="py-2.5 px-3 font-medium text-right">Time</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs font-mono tabular-nums">
              {entries.map((entry) => (
                <tr
                  key={entry.id}
                  className="hover:bg-slate-900/60 transition-colors"
                >
                  <td className="py-2.5 px-4 text-slate-200 max-w-[220px] truncate" title={entry.expression}>
                    {entry.expression}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400">
                    {entry.angleMode}
                  </td>
                  <td className="py-2.5 px-4 text-right text-cyan-300 font-semibold">
                    {entry.result}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-400">
                    {entry.durationMs.toFixed(1)} ms
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onRecall(entry)}
                      className="text-xs text-slate-300 hover:text-cyan-300 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                    >
                      Load
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
