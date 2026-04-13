import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconMoon,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSun,
  IconTrash,
  IconUndoArrow,
} from '../components/Icons.jsx';
import { apiFetch, clearToken, parseJsonOrEmpty } from '../api.js';
import '../App.css';

const THEME_KEY = 'tasks-theme';

function matchesSearch(task, q) {
  if (!q.trim()) return true;
  const s = q.trim().toLowerCase();
  const title = (task.title || '').toLowerCase();
  const desc = (task.description || '').toLowerCase();
  return title.includes(s) || desc.includes(s);
}

function EmptyIllustration() {
  return (
    <svg className="empty__art" viewBox="0 0 200 200" aria-hidden>
      <ellipse cx="100" cy="175" rx="55" ry="10" fill="currentColor" opacity="0.15" />
      <path
        d="M55 140 L55 95 L85 75 L115 75 L145 95 L145 140 Q145 155 130 155 L70 155 Q55 155 55 140Z"
        fill="currentColor"
        opacity="0.35"
      />
      <circle cx="100" cy="55" r="28" fill="currentColor" opacity="0.5" />
      <path d="M82 52 Q100 38 118 52" stroke="currentColor" strokeWidth="3" fill="none" opacity="0.7" />
      <rect x="88" y="78" width="24" height="38" rx="4" fill="currentColor" opacity="0.45" />
      <circle cx="125" cy="115" r="22" stroke="currentColor" strokeWidth="3" fill="none" opacity="0.6" />
      <line x1="140" y1="130" x2="158" y2="148" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

export default function TasksPage() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState(() => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === 'dark' || t === 'light' ? t : 'light';
    } catch {
      return 'light';
    }
  });
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, incomplete: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);

  const [modal, setModal] = useState(null);
  const [modalNote, setModalNote] = useState('');
  const modalFirstField = useRef(null);

  const [undo, setUndo] = useState(null);
  /** Счётчик для перерисовки таймера UNDO (React не ререндерит, если state не меняется по ссылке). */
  const [undoTick, setUndoTick] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const loadStats = useCallback(async () => {
    try {
      const res = await apiFetch('/stats');
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
      setStats({
        total: data?.total ?? 0,
        completed: data?.completed ?? 0,
        incomplete: data?.incomplete ?? 0,
      });
    } catch {
      setStats({ total: 0, completed: 0, incomplete: 0 });
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch('/tasks');
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
      setTasks(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || 'Failed to load tasks');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadTasks(), loadStats()]);
  }, [loadTasks, loadStats]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (!filterOpen) return;
    function onDown(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setFilterOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [filterOpen]);

  useEffect(() => {
    if (!modal) return;
    function onKey(e) {
      if (e.key === 'Escape') setModal(null);
    }
    document.addEventListener('keydown', onKey);
    const t = requestAnimationFrame(() => modalFirstField.current?.focus());
    return () => {
      cancelAnimationFrame(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [modal]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (!matchesSearch(task, search)) return false;
      if (filter === 'complete') return task.completed;
      if (filter === 'incomplete') return !task.completed;
      return true;
    });
  }, [tasks, search, filter]);

  const filterButtonLabel =
    filter === 'complete' ? 'COMPLETE' : filter === 'incomplete' ? 'INCOMPLETE' : 'ALL';

  function openCreateModal() {
    setModal({ mode: 'create' });
    setModalNote('');
  }

  function openEditModal(task) {
    setModal({ mode: 'edit', task });
    setModalNote(task.title || '');
  }

  async function submitModal() {
    const text = modalNote.trim();
    if (!text || !modal) return;
    setError(null);
    try {
      if (modal.mode === 'create') {
        const res = await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify({ title: text, description: '' }),
        });
        const data = await parseJsonOrEmpty(res);
        if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
        setTasks((prev) => [...prev, data]);
      } else {
        const { task } = modal;
        const res = await apiFetch(`/tasks/${task.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: text }),
        });
        const data = await parseJsonOrEmpty(res);
        if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
        setTasks((prev) => prev.map((x) => (x.id === task.id ? data : x)));
      }
      setModal(null);
      await loadStats();
    } catch (e) {
      setError(e.message || 'Request failed');
    }
  }

  async function toggleTask(task) {
    setError(null);
    try {
      const res = await apiFetch(`/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: !task.completed }),
      });
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
      setTasks((prev) => prev.map((x) => (x.id === task.id ? data : x)));
      await loadStats();
    } catch (e) {
      setError(e.message || 'Update failed');
    }
  }

  async function deleteTask(task) {
    setError(null);
    const snapshot = {
      title: task.title,
      description: task.description || '',
      completed: !!task.completed,
    };
    try {
      const res = await apiFetch(`/tasks/${task.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await parseJsonOrEmpty(res);
        throw new Error(data?.error || `Error ${res.status}`);
      }
      setTasks((prev) => prev.filter((x) => x.id !== task.id));
      const until = Date.now() + 5000;
      setUndo({ snapshot, until });
      await loadStats();
    } catch (e) {
      setError(e.message || 'Delete failed');
    }
  }

  useEffect(() => {
    if (!undo) return undefined;
    const id = setInterval(() => {
      setUndoTick((t) => t + 1);
      setUndo((prev) => {
        if (!prev) return null;
        return Date.now() >= prev.until ? null : prev;
      });
    }, 200);
    return () => clearInterval(id);
  }, [undo]);

  async function performUndo() {
    if (!undo) return;
    const { snapshot } = undo;
    setUndo(null);
    setError(null);
    try {
      const res = await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: snapshot.title,
          description: snapshot.description,
        }),
      });
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
      let inserted = data;
      if (snapshot.completed) {
        const r2 = await apiFetch(`/tasks/${data.id}`, {
          method: 'PUT',
          body: JSON.stringify({ completed: true }),
        });
        const d2 = await parseJsonOrEmpty(r2);
        if (r2.ok) inserted = d2;
      }
      setTasks((prev) => [...prev, inserted]);
      await loadStats();
    } catch (e) {
      setError(e.message || 'Undo failed');
    }
  }

  function logout() {
    clearToken();
    navigate('/login', { replace: true });
  }

  const undoSeconds = useMemo(() => {
    if (!undo) return 0;
    return Math.max(0, Math.ceil((undo.until - Date.now()) / 1000));
  }, [undo, undoTick]);

  return (
    <div className="app" data-theme={theme}>
      <div className="app__inner">
        <h1 className="app__title">TODO LIST</h1>

        <div className="app__toolbar">
          <div className="search">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search note..."
              aria-label="Search notes"
            />
            <span className="search__icon" aria-hidden>
              <IconSearch />
            </span>
          </div>

          <div className="filter" ref={filterRef}>
            <button
              type="button"
              className="filter__btn"
              aria-expanded={filterOpen}
              aria-haspopup="listbox"
              onClick={() => setFilterOpen((o) => !o)}
            >
              {filterButtonLabel}
              {filterOpen ? <IconChevronUp width={18} height={18} /> : <IconChevronDown width={18} height={18} />}
            </button>
            {filterOpen ? (
              <div className="filter__menu" role="listbox">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'complete', label: 'Complete' },
                  { id: 'incomplete', label: 'Incomplete' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={filter === opt.id}
                    className={`filter__option${filter === opt.id ? ' filter__option--active' : ''}`}
                    onClick={() => {
                      setFilter(opt.id);
                      setFilterOpen(false);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="toolbar__right">
            <button
              type="button"
              className="theme-btn"
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <IconMoon width={22} height={22} /> : <IconSun width={22} height={22} />}
            </button>
            <button type="button" className="btn-logout" onClick={logout}>
              Выйти
            </button>
          </div>
        </div>

        {!loading ? (
          <div className="stats" aria-live="polite">
            <div className="stat">
              <div className="stat__value">{stats.total}</div>
              <div className="stat__label">Всего</div>
            </div>
            <div className="stat">
              <div className="stat__value">{stats.completed}</div>
              <div className="stat__label">Выполнено</div>
            </div>
            <div className="stat">
              <div className="stat__value">{stats.incomplete}</div>
              <div className="stat__label">Активные</div>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="loading">Loading…</div>
        ) : tasks.length === 0 ? (
          <div className="empty">
            <EmptyIllustration />
            <div className="empty__label">Empty…</div>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty">
            <p className="empty__label">No notes match filters.</p>
          </div>
        ) : (
          <ul className="task-list">
            {filteredTasks.map((task) => (
              <li key={task.id} className="task-row">
                <div className="task-row__check">
                  <button
                    type="button"
                    className={`cb${task.completed ? ' cb--done' : ''}`}
                    aria-pressed={task.completed}
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                    onClick={() => toggleTask(task)}
                  >
                    {task.completed ? <IconCheck /> : null}
                  </button>
                </div>
                <div className={`task-row__text${task.completed ? ' task-row__text--done' : ''}`}>
                  {task.title}
                  {task.description ? <div className="task-row__desc">{task.description}</div> : null}
                </div>
                <div className="task-row__actions">
                  <button
                    type="button"
                    className="icon-action icon-action--edit"
                    aria-label="Edit note"
                    onClick={() => openEditModal(task)}
                  >
                    <IconPencil />
                  </button>
                  <button
                    type="button"
                    className="icon-action icon-action--delete"
                    aria-label="Delete note"
                    onClick={() => deleteTask(task)}
                  >
                    <IconTrash />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button type="button" className="fab" aria-label="New note" onClick={openCreateModal}>
        <IconPlus />
      </button>

      {modal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <h2 id="modal-title" className="modal__title">
              {modal.mode === 'create' ? 'NEW NOTE' : 'EDIT NOTE'}
            </h2>
            <input
              ref={modalFirstField}
              className="modal__input"
              value={modalNote}
              onChange={(e) => setModalNote(e.target.value)}
              placeholder="Input your note..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitModal();
                }
              }}
            />
            <div className="modal__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" onClick={submitModal}>
                Apply
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {undo && undoSeconds > 0 ? (
        <button type="button" className="undo-toast" onClick={performUndo}>
          <span className="undo-toast__badge">{undoSeconds}</span>
          <span>UNDO</span>
          <span className="undo-toast__icon" aria-hidden>
            <IconUndoArrow />
          </span>
        </button>
      ) : null}
    </div>
  );
}
