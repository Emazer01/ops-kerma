'use client';

import React, { useRef } from 'react';
import { CheckCircle2, Circle, Download, Eye, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { downloadAuthorizedFile } from '@/lib/api';
import {
  createEmptyPrepTodo,
  evaluatePrepTodos,
  isPrepTodoFulfilled,
  PrepTodoItem,
} from '@/lib/prepTodos';
import { FileRecord } from '@/lib/types';
import { formatFileSize } from '@/lib/utils';

interface PrepTodoListEditorProps {
  items: PrepTodoItem[];
  onChange: (items: PrepTodoItem[]) => void;
  existingDocuments?: FileRecord[];
  pendingFilesMap?: Record<string, File[]>;
  onPendingFilesChange?: (todoId: string, files: File[]) => void;
  onUploadItemFiles?: (todoId: string, files: File[]) => Promise<void>;
  onDeleteDocument?: (todoId: string, docId: string) => Promise<void>;
  onPreviewDocument?: (doc: FileRecord) => void;
  canEdit?: boolean;
  canUpload?: boolean;
  canDeleteDoc?: boolean;
  uploadingItemId?: string | null;
}

export function PrepTodoListEditor({
  items,
  onChange,
  existingDocuments = [],
  pendingFilesMap = {},
  onPendingFilesChange,
  onUploadItemFiles,
  onDeleteDocument,
  onPreviewDocument,
  canEdit = true,
  canUpload = true,
  canDeleteDoc = false,
  uploadingItemId = null,
}: PrepTodoListEditorProps) {
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  const docById = React.useMemo(() => {
    const map = new Map<string, FileRecord>();
    for (const doc of existingDocuments) {
      map.set(doc.id, doc);
    }
    return map;
  }, [existingDocuments]);

  const existingDocIds = React.useMemo(
    () => new Set(existingDocuments.map((d) => d.id)),
    [existingDocuments]
  );

  const progress = React.useMemo(
    () => evaluatePrepTodos(items, existingDocuments, pendingFilesMap),
    [items, existingDocuments, pendingFilesMap]
  );

  const updateItem = (todoId: string, patch: Partial<PrepTodoItem>) => {
    onChange(items.map((item) => (item.id === todoId ? { ...item, ...patch } : item)));
  };

  const handleAddItem = () => {
    onChange([...items, createEmptyPrepTodo()]);
  };

  const handleRemoveItem = (todoId: string) => {
    onChange(items.filter((item) => item.id !== todoId));
    if (onPendingFilesChange) {
      onPendingFilesChange(todoId, []);
    }
  };

  const handleFileSelected = async (todoId: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (onUploadItemFiles) {
      await onUploadItemFiles(todoId, files);
    } else if (onPendingFilesChange) {
      const existingPending = pendingFilesMap[todoId] || [];
      onPendingFilesChange(todoId, [...existingPending, ...files]);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:grid md:grid-cols-12 md:flex-1 gap-3 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <div className="md:col-span-5">Item Persiapan (To-Do)</div>
          <div className="md:col-span-7">File / Catatan</div>
        </div>
        <span className="md:hidden text-xs font-semibold text-slate-600">Daftar Item Persiapan</span>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              progress.isAllFulfilled
                ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                : 'border-amber-200 bg-amber-100 text-amber-800'
            }`}
          >
            {progress.total === 0
              ? 'Tidak ada item persiapan'
              : `${progress.fulfilled}/${progress.total} item terpenuhi`}
          </span>
          {canEdit && (
            <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="shrink-0">
              <Plus className="h-3.5 w-3.5" /> Tambah Item
            </Button>
          )}
        </div>
      </div>

      {/* Rows */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
          Belum ada daftar instruksi persiapan.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const attachedDocs = item.documentIds
              .map((docId) => docById.get(docId))
              .filter((d): d is FileRecord => Boolean(d));
            const pendingFiles = pendingFilesMap[item.id] || [];
            const isUploading = uploadingItemId === item.id;
            const isFulfilled = isPrepTodoFulfilled(item, existingDocIds, pendingFiles.length);

            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition hover:border-slate-300"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  {/* Left: Status Indicator + Number + Task */}
                  <div className="md:col-span-5 flex items-center gap-2 min-w-0">
                    <span
                      title={
                        isFulfilled
                          ? 'Terpenuhi (memiliki dokumen/catatan)'
                          : 'Isi catatan atau unggah dokumen untuk menyelesaikan item ini'
                      }
                      className="inline-flex shrink-0 items-center"
                    >
                      {isFulfilled ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-amber-500" />
                      )}
                    </span>
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-[#14243A]">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={item.task}
                      disabled={!canEdit}
                      onChange={(e) => updateItem(item.id, { task: e.target.value })}
                      placeholder="Contoh: ND peminjaman tempat, ND undangan, Dokumen PPT..."
                      className={`min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs ${
                        isFulfilled ? 'text-[#14243A] font-medium' : 'text-[#14243A]'
                      } disabled:bg-slate-50`}
                    />
                  </div>

                  {/* Right: Note + File Upload + Attached/Pending Files */}
                  <div className="md:col-span-7 flex flex-col gap-2 min-w-0">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                      <input
                        type="text"
                        value={item.note}
                        disabled={!canEdit}
                        onChange={(e) => updateItem(item.id, { note: e.target.value })}
                        placeholder="Tulis catatan/keterangan (opsional) atau unggah file..."
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 disabled:bg-slate-50"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canUpload && (
                          <>
                            <input
                              ref={(el) => {
                                fileInputsRef.current[item.id] = el;
                              }}
                              type="file"
                              multiple
                              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                              className="hidden"
                              onChange={async (e) => {
                                const selected = e.target.files;
                                await handleFileSelected(item.id, selected);
                                e.target.value = '';
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={isUploading}
                              loadingText="Mengunggah..."
                              onClick={() => fileInputsRef.current[item.id]?.click()}
                              className="w-full sm:w-auto shrink-0 whitespace-nowrap"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Upload Dokumen
                            </Button>
                          </>
                        )}
                        {canEdit && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveItem(item.id)}
                            title="Hapus item"
                            className="shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Uploaded Documents */}
                    {attachedDocs.length > 0 && (
                      <div className="space-y-1">
                        {attachedDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                              <span className="truncate font-medium text-[#14243A]">{doc.originalName}</span>
                              <span className="shrink-0 text-slate-500">({formatFileSize(doc.fileSize)})</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {onPreviewDocument && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onPreviewDocument(doc)}
                                  title="Preview"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  downloadAuthorizedFile(`/files/activity-doc/${doc.id}/download`, doc.originalName)
                                }
                                title="Unduh"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                              {canDeleteDoc && onDeleteDocument && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onDeleteDocument(item.id, doc.id)}
                                  title="Hapus dokumen"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Pending Files (before form submit) */}
                    {pendingFiles.length > 0 && (
                      <div className="space-y-1">
                        {pendingFiles.map((file, fileIdx) => (
                          <div
                            key={`${file.name}-${fileIdx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                              <span className="truncate font-medium text-[#14243A]">{file.name}</span>
                              <span className="shrink-0 text-slate-500">
                                ({formatFileSize(file.size)}) • Menunggu disimpan
                              </span>
                            </div>
                            {onPendingFilesChange && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPendingFilesChange(
                                    item.id,
                                    pendingFiles.filter((_, idxToRemove) => idxToRemove !== fileIdx)
                                  )
                                }
                                className="shrink-0 text-slate-400 hover:text-red-600"
                                title="Batalkan file"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
