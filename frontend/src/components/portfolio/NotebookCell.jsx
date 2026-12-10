import { NOTEBOOK_SECTIONS, useNotebookCell } from "./NotebookContext";

/**
 * Kaggle-style ML notebook cell container.
 * Renders the numbered section heading, In [ ] / In [n] execution gutter,
 * code preview, and run-to-open output area.
 */
export default function NotebookCell({
  id,
  initialCount = 1,
  initialDurationMs = 18,
  filename,
  cellType = "code",
  badge,
  codeLines = [],
  rawData,
  onRun,
  children,
}) {
  const { cell, runCell, toggleCollapse, toggleViewMode } = useNotebookCell(
    id,
    initialCount,
    initialDurationMs
  );

  const meta = NOTEBOOK_SECTIONS.find((s) => s.id === id);
  const isRunning = cell.status === "running";
  const isExecuted = Boolean(cell.executed);
  const isRaw = cell.viewMode === "raw";

  const handleRun = () => {
    runCell();
    if (onRun) onRun((cell.runNonce ?? 0) + 1);
  };

  const gutterLabel = isRunning
    ? "In [*]:"
    : isExecuted && cell.count != null
      ? `In [${cell.count}]:`
      : "In [ ]:";

  return (
    <div className="nb-cell-wrap">
      {meta && (
        <div className="nb-md-heading">
          <span className="nb-md-hash" aria-hidden="true">##</span>
          <span className="nb-md-num">{meta.num}.</span>
          <span className="nb-md-title">{meta.title}</span>
        </div>
      )}

      <article
        className={`nb-cell${isRunning ? " nb-cell--running" : ""}${!isExecuted ? " nb-cell--pending" : ""}${cell.collapsed ? " nb-cell--collapsed" : ""}`}
        data-cell-id={id}
        data-executed={isExecuted ? "true" : "false"}
      >
        <div className="nb-gutter" aria-hidden="true">
          <span className="nb-exec-label">{gutterLabel}</span>
          <span className="nb-exec-rail" />
        </div>

        <div className="nb-cell-main">
          <header className="nb-cell-bar">
            <div className="nb-cell-meta">
              <span className={`nb-cell-kind nb-cell-kind--${cellType}`}>
                {cellType === "markdown" ? "md" : "py"}
              </span>
              <span className="nb-cell-filename">{filename}</span>
              {badge && <span className="nb-cell-badge">{badge}</span>}
            </div>

            <div className="nb-cell-actions">
              {isExecuted && rawData !== undefined && (
                <button
                  type="button"
                  className={`nb-btn-ghost${isRaw ? " is-active" : ""}`}
                  onClick={toggleViewMode}
                  aria-pressed={isRaw}
                  title="Toggle raw profile JSON"
                >
                  {isRaw ? "Rendered" : "Raw JSON"}
                </button>
              )}
              {isExecuted && (
                <button
                  type="button"
                  className="nb-btn-ghost"
                  onClick={toggleCollapse}
                  aria-expanded={!cell.collapsed}
                  title={cell.collapsed ? "Show output" : "Hide output"}
                >
                  {cell.collapsed ? "Show Output" : "Hide Output"}
                </button>
              )}
              <button
                type="button"
                className="nb-btn-run"
                onClick={handleRun}
                disabled={isRunning}
                aria-label={`Run cell ${filename}`}
              >
                <span className="nb-btn-run-icon" aria-hidden="true">
                  {isRunning ? "●" : "▶"}
                </span>
                <span>{isRunning ? "Running" : isExecuted ? "Re-run" : "Run"}</span>
              </button>
            </div>
          </header>

          {codeLines.length > 0 && (
            <pre className="nb-code-block" aria-label={`Cell code for ${filename}`}>
              <code>
                {codeLines.map((line, i) => (
                  <span key={i} className="nb-code-line">
                    <span className="nb-line-num">{i + 1}</span>
                    <span>{line}</span>
                  </span>
                ))}
              </code>
            </pre>
          )}

          {!isExecuted ? (
            <div className="nb-unexecuted-bar">
              <span className="nb-unexecuted-msg">
                {isRunning
                  ? "Executing cell..."
                  : "Output hidden — run this cell to view section output"}
              </span>
              <button
                type="button"
                className="nb-unexecuted-run"
                onClick={handleRun}
                disabled={isRunning}
              >
                <span aria-hidden="true">▶</span> {isRunning ? "Running..." : "Run Cell"}
              </button>
            </div>
          ) : (
            !cell.collapsed && (
              <div className="nb-output-wrap">
                <div className="nb-output-meta">
                  <span className="nb-out-prompt">Out [{cell.count}]:</span>
                  <span className="nb-out-status">
                    <span className="nb-out-check" aria-hidden="true">✓</span>
                    <span>{cell.durationMs}ms</span>
                  </span>
                </div>

                <div className="nb-output-body" data-run-nonce={cell.runNonce}>
                  {isRaw && rawData !== undefined ? (
                    <pre className="nb-raw-json">
                      <code>{JSON.stringify(rawData, null, 2)}</code>
                    </pre>
                  ) : (
                    typeof children === "function" ? children(cell) : children
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </article>
    </div>
  );
}
