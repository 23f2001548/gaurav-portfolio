import { useEffect, useState } from "react";
import { NOTEBOOK_SECTIONS, useNotebookKernel } from "./NotebookContext";

/**
 * Kaggle-style Table of Contents / Outline sidebar.
 * Tracks active scroll section, shows per-cell execution state, and provides Run All / Reset.
 */
export default function NotebookOutline() {
  const kernel = useNotebookKernel();
  const [activeAnchor, setActiveAnchor] = useState("home");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target?.id) {
          setActiveAnchor(visible.target.id);
        }
      },
      { rootMargin: "-25% 0px -60% 0px" }
    );

    NOTEBOOK_SECTIONS.forEach(({ anchor }) => {
      const el = document.getElementById(anchor);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  if (!kernel) return null;

  const { cells, executedCount, totalCells, kernelBusy, runAll, resetOutputs } = kernel;

  return (
    <aside className="nb-outline" aria-label="Notebook outline">
      <div className="nb-outline-card">
        <div className="nb-outline-head">
          <span className="nb-outline-title">Outline</span>
          <span className="nb-outline-progress">
            {executedCount}/{totalCells} run
          </span>
        </div>

        <ol className="nb-outline-list">
          {NOTEBOOK_SECTIONS.map((sec) => {
            const cell = cells[sec.id];
            const isActive = activeAnchor === sec.anchor;
            const isRunning = cell?.status === "running";
            const isDone = Boolean(cell?.executed);

            return (
              <li key={sec.id}>
                <a
                  href={`#${sec.anchor}`}
                  className={`nb-outline-item${isActive ? " is-active" : ""}`}
                  onClick={() => setActiveAnchor(sec.anchor)}
                >
                  <span className="nb-outline-num">{sec.num}.</span>
                  <span className="nb-outline-text">{sec.title}</span>
                  <span
                    className={`nb-outline-state${isRunning ? " is-running" : isDone ? " is-done" : ""}`}
                    title={isRunning ? "Running" : isDone ? `Executed [${cell.count}]` : "Not executed"}
                    aria-hidden="true"
                  >
                    {isRunning ? "●" : isDone ? "✓" : "○"}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>

        <div className="nb-outline-footer">
          <button
            type="button"
            className="nb-outline-runall"
            onClick={runAll}
            disabled={kernelBusy}
          >
            <span aria-hidden="true">▶</span> Run All Cells
          </button>
          {executedCount > 1 && (
            <button
              type="button"
              className="nb-outline-reset"
              onClick={resetOutputs}
              disabled={kernelBusy}
              title="Reset outputs except profile"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
