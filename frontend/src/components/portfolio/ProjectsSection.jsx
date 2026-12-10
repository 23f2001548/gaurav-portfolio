import NotebookCell from "./NotebookCell";

function inferDomain(project) {
  const haystack = `${project.description ?? ""} ${(project.tech ?? []).join(" ")}`.toLowerCase();
  if (/pytorch|deberta|transformers|nlp|kaggle/.test(haystack)) {
    return "Deep Learning · NLP";
  }
  if (/celery|redis|flask/.test(haystack)) {
    return "Full-Stack · Async Workers";
  }
  return "Web App · Tooling";
}

function hasModelBenchmark(project) {
  return (project.highlights ?? []).some((h) => /deberta|bilstm|tf-idf|0\.75644/i.test(h));
}

function ProjectRunCard({ project, index }) {
  const domain = inferDomain(project);
  const benchmarked = hasModelBenchmark(project);
  const links = project.links ?? {};

  return (
    <article className="nb-exp-card">
      <div className="nb-exp-header">
        <div className="nb-exp-id-wrap">
          <span className="nb-exp-id">EXP-{String(index + 1).padStart(2, "0")}</span>
          <span className="nb-exp-domain">{domain}</span>
        </div>
        {benchmarked && (
          <span className="nb-exp-metric">Kaggle 0.75644</span>
        )}
      </div>

      <h3 className="nb-exp-title">{project.name}</h3>
      <p className="nb-exp-desc">{project.description}</p>

      {benchmarked && (
        <div className="nb-benchmark-strip" aria-label="Model comparison pipeline">
          <span className="nb-bench-step">
            <span className="nb-bench-stage">Baseline</span>
            <span className="nb-bench-name">TF-IDF + LogReg</span>
          </span>
          <span className="nb-bench-sep" aria-hidden="true">›</span>
          <span className="nb-bench-step">
            <span className="nb-bench-stage">Sequence</span>
            <span className="nb-bench-name">BiLSTM (scratch)</span>
          </span>
          <span className="nb-bench-sep" aria-hidden="true">›</span>
          <span className="nb-bench-step nb-bench-step--best">
            <span className="nb-bench-stage">Best · 0.75644</span>
            <span className="nb-bench-name">DeBERTa-v3-base</span>
          </span>
        </div>
      )}

      {project.highlights?.length > 0 && (
        <ul className="nb-exp-highlights">
          {project.highlights.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      )}

      <div className="nb-exp-footer">
        <div className="nb-exp-tech">
          {(project.tech ?? []).map((t) => (
            <span key={t} className="nb-tech-chip">
              {t}
            </span>
          ))}
        </div>

        <div className="nb-exp-links">
          {links.github && (
            <a href={links.github} target="_blank" rel="noreferrer" className="nb-exp-link">
              GitHub ↗
            </a>
          )}
          {links.live && (
            <a href={links.live} target="_blank" rel="noreferrer" className="nb-exp-link">
              Live Demo ↗
            </a>
          )}
          {links.model && (
            <a href={links.model} target="_blank" rel="noreferrer" className="nb-exp-link nb-exp-link--model">
              Model Weights ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ProjectsSection({ projects = [] }) {
  return (
    <section id="projects" className="nb-section">
      <NotebookCell
        id="03-projects"
        initialCount={3}
        initialDurationMs={128}
        filename="03_model_experiments.py"
        badge={`${projects.length} experiments · verified`}
        codeLines={[
          `experiments = registry.list(ordered=True)`,
          `for exp in experiments: exp.log_metrics_and_artifacts()`,
        ]}
        rawData={projects}
      >
        <div className="nb-section-header">
          <h2 className="nb-section-heading">Experiments &amp; deployed systems</h2>
          <p className="nb-section-sub">
            Model comparisons, competition pipelines, and production web applications.
          </p>
        </div>

        <div className="nb-exp-grid">
          {projects.map((p, i) => (
            <ProjectRunCard key={p.name} project={p} index={i} />
          ))}
        </div>
      </NotebookCell>
    </section>
  );
}
