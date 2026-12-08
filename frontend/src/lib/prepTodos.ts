export interface PrepTodoItem {
  id: string;
  task: string;
  note: string;
  documentIds: string[];
  completed: boolean;
}

function generateTodoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `todo-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyPrepTodo(): PrepTodoItem {
  return {
    id: generateTodoId(),
    task: '',
    note: '',
    documentIds: [],
    completed: false,
  };
}

export function parsePrepTodos(raw?: string | null): PrepTodoItem[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as { items?: unknown };
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
      return parsed.items.map((item, idx) => {
        const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: typeof record.id === 'string' && record.id ? record.id : `item-${idx}`,
          task: typeof record.task === 'string' ? record.task : '',
          note: typeof record.note === 'string' ? record.note : '',
          documentIds: Array.isArray(record.documentIds)
            ? record.documentIds.filter((id): id is string => typeof id === 'string')
            : [],
          completed: Boolean(record.completed),
        };
      });
    }
  } catch {
    // Fallback for legacy plain-text preparation instructions
  }

  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => ({
      id: `legacy-${idx}`,
      task: line,
      note: '',
      documentIds: [],
      completed: false,
    }));
}

export function isPrepTodoFulfilled(
  item: PrepTodoItem,
  existingDocIds?: Set<string>,
  pendingCount = 0
): boolean {
  const validDocs = existingDocIds
    ? item.documentIds.filter((id) => existingDocIds.has(id)).length
    : item.documentIds.length;
  return validDocs > 0 || pendingCount > 0 || item.note.trim().length > 0;
}

export function evaluatePrepTodos(
  items: PrepTodoItem[],
  existingDocuments?: Array<{ id: string }>,
  pendingFilesMap?: Record<string, File[]>
): {
  total: number;
  fulfilled: number;
  missingTasks: string[];
  isAllFulfilled: boolean;
} {
  const existingDocIds = existingDocuments
    ? new Set(existingDocuments.map((d) => d.id))
    : undefined;
  const nonEmptyItems = items.filter((item) => item.task.trim().length > 0);
  const missingTasks: string[] = [];
  let fulfilled = 0;

  for (const item of nonEmptyItems) {
    const pendingCount = pendingFilesMap?.[item.id]?.length || 0;
    if (isPrepTodoFulfilled(item, existingDocIds, pendingCount)) {
      fulfilled += 1;
    } else {
      missingTasks.push(item.task.trim());
    }
  }

  const total = nonEmptyItems.length;
  return {
    total,
    fulfilled,
    missingTasks,
    isAllFulfilled: fulfilled === total,
  };
}

export function serializePrepTodos(items: PrepTodoItem[]): string {
  const cleaned = items
    .map((item) => {
      const note = (item.note || '').trim();
      const documentIds = Array.isArray(item.documentIds) ? item.documentIds : [];
      return {
        id: item.id || generateTodoId(),
        task: item.task.trim(),
        note,
        documentIds,
        completed: documentIds.length > 0 || note.length > 0,
      };
    })
    .filter((item) => item.task.length > 0);

  return JSON.stringify({
    version: 1,
    items: cleaned,
  });
}
