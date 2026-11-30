'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export function SortHeader({
  label,
  field,
  activeField,
  sortOrder,
  onSort,
}: {
  label: string;
  field: string;
  activeField: string;
  sortOrder: 'asc' | 'desc';
  onSort: (field: string) => void;
}) {
  const isActive = activeField === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#14243A] transition-colors"
    >
      <span>{label}</span>
      {isActive ? (
        sortOrder === 'asc' ? (
          <ArrowUp className="h-3.5 w-3.5 text-[#1D3557]" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5 text-[#1D3557]" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
      )}
    </button>
  );
}
