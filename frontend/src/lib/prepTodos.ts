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

export function serializePrepTodos(items: PrepTodoItem[]): string {
  const cleaned = items
    .map((item) => ({
      id: item.id || generateTodoId(),
      task: item.task.trim(),
      note: (item.note || '').trim(),
      documentIds: Array.isArray(item.documentIds) ? item.documentIds : [],
      completed: Boolean(item.completed),
    }))
    .filter((item) => item.task.length > 0);

  return JSON.stringify({
    version: 1,
    items: cleaned,
  });
}
