import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export const NOTEBOOK_SECTIONS = [
  { id: "01-hero",      anchor: "home",      num: "1", shortTitle: "Overview",    title: "Candidate Profile",       filename: "01_candidate_profile.py" },
  { id: "02-about",     anchor: "about",     num: "2", shortTitle: "About",       title: "Research Summary",        filename: "02_research_summary.md" },
  { id: "03-projects",  anchor: "projects",  num: "3", shortTitle: "Experiments", title: "Experiments & Systems",   filename: "03_model_experiments.py" },
  { id: "04-skills",    anchor: "skills",    num: "4", shortTitle: "Stack",       title: "ML & Engineering Stack",  filename: "04_environment_stack.py" },
  { id: "05-education", anchor: "education", num: "5", shortTitle: "Credentials", title: "Academic & Credentials",  filename: "05_academic_credentials.py" },
  { id: "06-contact",   anchor: "contact",   num: "6", shortTitle: "Connect",     title: "Connect & AI Endpoint",   filename: "06_inference_endpoint.py" },
];

const DEFAULT_CELLS = {
  "01-hero":      { count: 1,    executed: true,  status: "done", durationMs: 42,  runNonce: 1, collapsed: false, viewMode: "output" },
  "02-about":     { count: null, executed: false, status: "idle", durationMs: 14,  runNonce: 0, collapsed: false, viewMode: "output" },
  "03-projects":  { count: null, executed: false, status: "idle", durationMs: 128, runNonce: 0, collapsed: false, viewMode: "output" },
  "04-skills":    { count: null, executed: false, status: "idle", durationMs: 31,  runNonce: 0, collapsed: false, viewMode: "output" },
  "05-education": { count: null, executed: false, status: "idle", durationMs: 19,  runNonce: 0, collapsed: false, viewMode: "output" },
  "06-contact":   { count: null, executed: false, status: "idle", durationMs: 9,   runNonce: 0, collapsed: false, viewMode: "output" },
};

const CELL_ORDER = NOTEBOOK_SECTIONS.map((s) => s.id);

const NotebookContext = createContext(null);

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function NotebookProvider({ children }) {
  const [cells, setCells] = useState(DEFAULT_CELLS);
  const nextExecRef = useRef(2);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const runCell = useCallback((cellId) => {
    const delay = prefersReducedMotion() ? 0 : 260;

    setCells((prev) => ({
      ...prev,
      [cellId]: {
        ...(prev[cellId] ?? { count: null, executed: false, durationMs: 18, runNonce: 0, collapsed: false, viewMode: "output" }),
        status: delay === 0 ? "done" : "running",
        collapsed: false,
      },
    }));

    const finish = () => {
      const execNum = nextExecRef.current;
      nextExecRef.current += 1;

      setCells((prev) => {
        const cur = prev[cellId] ?? { durationMs: 18, runNonce: 0, viewMode: "output" };
        return {
          ...prev,
          [cellId]: {
            ...cur,
            count: execNum,
            executed: true,
            status: "done",
            collapsed: false,
            runNonce: (cur.runNonce ?? 0) + 1,
          },
        };
      });
    };

    if (delay === 0) {
      finish();
    } else {
      schedule(finish, delay);
    }
  }, [schedule]);

  const runAll = useCallback(() => {
    const stepMs = prefersReducedMotion() ? 0 : 180;
    CELL_ORDER.forEach((id, idx) => {
      if (stepMs === 0) {
        runCell(id);
      } else {
        schedule(() => runCell(id), idx * stepMs);
      }
    });
  }, [runCell, schedule]);

  const resetOutputs = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    nextExecRef.current = 2;
    setCells(DEFAULT_CELLS);
  }, []);

  const toggleCollapse = useCallback((cellId) => {
    setCells((prev) => {
      const cur = prev[cellId] ?? { count: 1, executed: true, status: "done", durationMs: 18, runNonce: 1, collapsed: false, viewMode: "output" };
      return { ...prev, [cellId]: { ...cur, collapsed: !cur.collapsed } };
    });
  }, []);

  const toggleViewMode = useCallback((cellId) => {
    setCells((prev) => {
      const cur = prev[cellId] ?? { count: 1, executed: true, status: "done", durationMs: 18, runNonce: 1, collapsed: false, viewMode: "output" };
      return {
        ...prev,
        [cellId]: { ...cur, viewMode: cur.viewMode === "raw" ? "output" : "raw", collapsed: false },
      };
    });
  }, []);

  const kernelBusy = useMemo(
    () => Object.values(cells).some((c) => c.status === "running"),
    [cells]
  );

  const executedCount = useMemo(
    () => Object.values(cells).filter((c) => c.executed).length,
    [cells]
  );

  const value = useMemo(
    () => ({
      cells,
      kernelBusy,
      executedCount,
      totalCells: CELL_ORDER.length,
      runCell,
      runAll,
      resetOutputs,
      toggleCollapse,
      toggleViewMode,
    }),
    [cells, kernelBusy, executedCount, runCell, runAll, resetOutputs, toggleCollapse, toggleViewMode]
  );

  return <NotebookContext.Provider value={value}>{children}</NotebookContext.Provider>;
}

/**
 * Access notebook kernel state for a cell. Falls back to executed local state
 * when a section component is rendered standalone in isolated tests.
 */
export function useNotebookCell(cellId, initialCount = 1, initialDurationMs = 18) {
  const ctx = useContext(NotebookContext);
  const [localState, setLocalState] = useState({
    count: initialCount,
    executed: true,
    status: "done",
    durationMs: initialDurationMs,
    runNonce: 1,
    collapsed: false,
    viewMode: "output",
  });

  if (ctx) {
    const cell = ctx.cells[cellId] ?? localState;
    return {
      cell,
      runCell: () => ctx.runCell(cellId),
      toggleCollapse: () => ctx.toggleCollapse(cellId),
      toggleViewMode: () => ctx.toggleViewMode(cellId),
    };
  }

  return {
    cell: localState,
    runCell: () =>
      setLocalState((prev) => ({
        ...prev,
        count: (prev.count ?? 0) + 1,
        executed: true,
        status: "done",
        collapsed: false,
        runNonce: (prev.runNonce ?? 0) + 1,
      })),
    toggleCollapse: () =>
      setLocalState((prev) => ({ ...prev, collapsed: !prev.collapsed })),
    toggleViewMode: () =>
      setLocalState((prev) => ({
        ...prev,
        viewMode: prev.viewMode === "raw" ? "output" : "raw",
        collapsed: false,
      })),
  };
}

export function useNotebookKernel() {
  return useContext(NotebookContext);
}
