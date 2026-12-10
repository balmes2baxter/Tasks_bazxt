import React, { useMemo, useState } from 'react';
import { Copy, Pin, Plus, Search, StickyNote, Trash2 } from 'lucide-react';
import { AppState, Note, NoteTag } from '../types';
import { formatShortDate, todayISO, uid } from '../utils/format';

interface NotesViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

const TAGS: NoteTag[] = ['Operación', 'Comercial', 'Ideas', 'Acuerdos'];

export function NotesView({ state, setState, onToast }: NotesViewProps) {
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<NoteTag | 'Todas'>('Todas');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState<NoteTag>('Operación');
  const [editingId, setEditingId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.notes
      .filter((n) => (selectedTag === 'Todas' ? true : n.tag === selectedTag))
      .filter((n) =>
        q ? n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) : true
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [state.notes, query, selectedTag]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    const note: Note = {
      id: uid('note'),
      title: title.trim() || 'Nota rápida',
      content: content.trim(),
      tag,
      pinned: false,
      updatedAt: todayISO(),
    };
    setState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    setTitle('');
    setContent('');
    onToast('Nota guardada');
  };

  const togglePin = (id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  };

  const updateNote = (id: string, patch: Partial<Note>) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: todayISO() } : n
      ),
    }));
  };

  const deleteNote = (id: string) => {
    setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
    onToast('Nota eliminada');
  };

  const copyNote = async (n: Note) => {
    try {
      await navigator.clipboard.writeText(`${n.title}\n\n${n.content}`);
      onToast('Nota copiada');
    } catch {
      onToast('No se pudo copiar');
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Note Composer */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3 shadow-2xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título de la nota..."
            className="flex-1 min-w-[200px] rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value as NoteTag)}
            className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {TAGS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Anota acuerdos, ideas de videos, objeciones de clientes o pendientes rápidos..."
          className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-xs px-4 py-2 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Guardar nota
          </button>
        </div>
      </form>

      {/* Search & Tag Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en tus notas..."
            className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['Todas', ...TAGS] as const).map((t) => (
            <button
              key={t}
              onClick={() => setSelectedTag(t)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                selectedTag === t
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          <StickyNote className="w-8 h-8 mx-auto mb-2 text-slate-400" />
          No hay notas que coincidan con tu búsqueda.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((n) => {
            const isEditing = editingId === n.id;
            return (
              <div
                key={n.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 flex flex-col justify-between gap-3 shadow-2xs transition ${
                  n.pinned
                    ? 'border-emerald-400/60 dark:border-emerald-500/40 ring-1 ring-emerald-500/10'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {n.tag}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => togglePin(n.id)}
                        className={`p-1 rounded-lg cursor-pointer transition ${
                          n.pinned
                            ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Fijar nota"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => copyNote(n)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copiar nota"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteNote(n.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={n.title}
                        onChange={(e) => updateNote(n.id, { title: e.target.value })}
                        className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-sm font-bold text-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={5}
                        value={n.content}
                        onChange={(e) => updateNote(n.id, { content: e.target.value })}
                        className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
                      />
                    </div>
                  ) : (
                    <>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                        {n.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                        {n.content}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                  <span>Act. {formatShortDate(n.updatedAt)}</span>
                  <button
                    onClick={() => setEditingId(isEditing ? null : n.id)}
                    className="font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer"
                  >
                    {isEditing ? 'Listo' : 'Editar'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
