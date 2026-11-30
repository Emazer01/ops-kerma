'use client';

import React, { useRef, useState } from 'react';
import { UploadCloud, X, File as FileIcon } from 'lucide-react';
import { formatFileSize } from '@/lib/utils';

export function FileUploadZone({
  files,
  onFilesChange,
  accept = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png',
  label = 'Seret berkas ke sini atau klik untuk memilih (multi-file)',
  hint = 'Format didukung: PDF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG (Maks. 25 MB/file)',
}: {
  files: File[];
  onFilesChange: (files: File[]) => void;
  accept?: string;
  label?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const addFiles = (newFiles: FileList | null) => {
    if (!newFiles) return;
    const merged = [...files, ...Array.from(newFiles)];
    onFilesChange(merged);
  };

  const removeFile = (idx: number) => {
    onFilesChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
          dragging
            ? 'border-[#C5A45B] bg-amber-50/40'
            : 'border-slate-300 bg-slate-50/60 hover:border-[#1D3557] hover:bg-slate-50'
        }`}
      >
        <UploadCloud className="h-8 w-8 text-[#1D3557]" />
        <p className="mt-2 text-sm font-medium text-slate-700">{label}</p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {files.map((f, idx) => (
            <li key={`${f.name}-${idx}`} className="flex items-center justify-between px-3 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileIcon className="h-4 w-4 shrink-0 text-slate-500" />
                <span className="truncate font-medium text-slate-800">{f.name}</span>
                <span className="shrink-0 text-slate-400">({formatFileSize(f.size)})</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile(idx);
                }}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
