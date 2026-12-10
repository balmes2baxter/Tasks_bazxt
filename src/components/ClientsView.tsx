import React, { useMemo, useState } from 'react';
import { Check, DollarSign, Plus, Search, Trash2 } from 'lucide-react';
import { AppState, SimpleClient } from '../types';
import { uid } from '../utils/format';

interface ClientsViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onRegisterPayment: (clientName: string) => void;
  onToast: (msg: string) => void;
}

export function ClientsView({
  state,
  setState,
  onRegisterPayment,
  onToast,
}: ClientsViewProps) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.clients
      .filter((c) =>
        q ? c.name.toLowerCase().includes(q) || c.note.toLowerCase().includes(q) : true
      )
      .sort((a, b) => Number(a.active) - Number(b.active));
  }, [state.clients, query]);

  const addClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cl: SimpleClient = {
      id: uid('c'),
      name: name.trim(),
      note: note.trim(),
      active: false,
      stepsDone: false,
    };
    setState((prev) => ({ ...prev, clients: [cl, ...prev.clients] }));
    setName('');
    setNote('');
    onToast('Comercio agregado');
  };

  const toggleActive = (id: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  };

  const deleteClient = (id: string) => {
    setState((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== id) }));
  };

  const activeCount = state.clients.filter((c) => c.active).length;

  return (
    <div className="space-y-4">
      {/* Quick Add Client */}
      <form
        onSubmit={addClient}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-wrap gap-2 shadow-2xs"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nuevo comercio o cliente..."
          className="flex-1 min-w-[180px] rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
          required
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota breve (opcional)..."
          className="flex-1 min-w-[160px] rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs px-4 py-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Agregar
        </button>
      </form>

      {/* Search + Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar comercio..."
            className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
          />
        </div>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {activeCount}/{state.clients.length} activos / cerrados
        </span>
      </div>

      {/* Simple List */}
      <div className="space-y-1.5">
        {filtered.map((client) => (
          <div
            key={client.id}
            className={`group rounded-2xl bg-white dark:bg-slate-900 border px-4 py-3 flex items-center justify-between gap-3 transition ${
              client.active
                ? 'border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/20 dark:bg-emerald-500/5'
                : 'border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => toggleActive(client.id)}
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition ${
                  client.active
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                }`}
                title={client.active ? 'Marcar en proceso' : 'Tachar como activo / listo'}
              >
                {client.active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </button>
              <div className="min-w-0">
                <div
                  className={`text-sm font-semibold truncate ${
                    client.active
                      ? 'line-through decoration-emerald-500/70 text-slate-500 dark:text-slate-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {client.name}
                </div>
                {client.note && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {client.note}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => onRegisterPayment(client.name)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3 py-1.5 transition cursor-pointer"
                title="Registrar pago de este cliente y ver tu %"
              >
                <DollarSign className="w-3.5 h-3.5" />
                Pago
              </button>
              <button
                onClick={() => deleteClient(client.id)}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-rose-500 p-1.5 cursor-pointer"
                aria-label="Eliminar comercio"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
