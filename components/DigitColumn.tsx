import React, { useMemo } from 'react';
import { Check, Minus } from 'lucide-react';
import { ALL_DIGITS } from '../types';

interface DigitColumnProps {
  index: number;
  label: string;
  selectedDigits: string[];
  onChange: (digits: string[]) => void;
}

export const DigitColumn: React.FC<DigitColumnProps> = ({
  index,
  label,
  selectedDigits,
  onChange,
}) => {
  const isAllSelected = selectedDigits.length === 10;
  const isNoneSelected = selectedDigits.length === 0;

  const handleToggle = (digit: string) => {
    if (selectedDigits.includes(digit)) {
      onChange(selectedDigits.filter((d) => d !== digit));
    } else {
      onChange([...selectedDigits, digit].sort());
    }
  };

  const toggleAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange([...ALL_DIGITS]);
    }
  };

  // Color coding headers based on index to give a nice gradient effect
  const headerColors = [
    'bg-blue-50 border-blue-200 text-blue-700',
    'bg-indigo-50 border-indigo-200 text-indigo-700',
    'bg-violet-50 border-violet-200 text-violet-700',
    'bg-purple-50 border-purple-200 text-purple-700',
    'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-700',
    'bg-pink-50 border-pink-200 text-pink-700',
  ];

  return (
    <div className="
      flex flex-col 
      w-[160px] md:w-auto md:min-w-[100px] flex-1 
      h-[280px] md:h-[360px] 
      bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200
    ">
      {/* Header */}
      <div className={`p-2 md:p-3 border-b text-center flex flex-col gap-1 ${headerColors[index]}`}>
        <span className="text-[10px] md:text-xs uppercase font-bold tracking-wider opacity-70">Digit {index + 1}</span>
        <span className="font-semibold text-xs md:text-sm leading-tight truncate" title={label}>{label}</span>
      </div>

      {/* Controls */}
      <div className="px-2 py-2 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
        <button
          onClick={toggleAll}
          className="text-xs font-medium px-2 py-1 rounded hover:bg-slate-200 text-slate-600 transition-colors w-full flex items-center justify-center gap-1 h-8"
        >
          {isAllSelected ? (
            <>
              <Minus size={12} /> Clear
            </>
          ) : (
            <>
              <Check size={12} /> Select All
            </>
          )}
        </button>
      </div>

      {/* Scrollable List */}
      <div className="overflow-y-auto custom-scrollbar p-1 flex-1">
        {ALL_DIGITS.map((digit) => {
          const isSelected = selectedDigits.includes(digit);
          return (
            <label
              key={digit}
              className={`
                flex items-center justify-between px-3 py-2 mb-1 rounded-lg cursor-pointer transition-all select-none touch-manipulation
                ${isSelected 
                  ? 'bg-slate-800 text-white shadow-sm' 
                  : 'text-slate-600 hover:bg-slate-100'}
              `}
            >
              <span className="font-mono font-bold text-base md:text-lg">{digit}</span>
              <input
                type="checkbox"
                className="hidden"
                checked={isSelected}
                onChange={() => handleToggle(digit)}
              />
              {isSelected && <Check size={16} strokeWidth={3} />}
            </label>
          );
        })}
      </div>
      
      {/* Footer Status */}
      <div className="p-2 bg-slate-50 text-[10px] md:text-xs text-center border-t border-slate-100 text-slate-500">
         {isNoneSelected ? 'Wildcard (*)' : `${selectedDigits.length} selected`}
      </div>
    </div>
  );
};