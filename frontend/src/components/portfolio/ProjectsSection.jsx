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

function ProjectRunRow({ project }) {
  const domain = inferDomain(project);
  const benchmarked = hasModelBenchmark(project);
  const links = project.links ?? {};

  return (
    <article className="nb-exp-row">
      <div className="nb-exp-header">
        <div className="nb-exp-title-group">
          <h3 className="nb-exp-title">{project.name}</h3>
          <span className="nb-exp-domain">{domain}</span>
        </div>
        {benchmarked && (
          <span className="nb-exp-metric">Kaggle 0.75644</span>
        )}
      </div>

      <p className="nb-exp-desc">{project.description}</p>

      {benchmarked && (
        <p className="nb-benchmark-line" aria-label="Model comparison pipeline">
          <span className="nb-bench-label">Models compared:</span>{" "}
          <span>TF-IDF + LogReg</span>
          <span className="nb-bench-sep" aria-hidden="true"> › </span>
          <span>BiLSTM (from scratch)</span>
          <span className="nb-bench-sep" aria-hidden="true"> › </span>
          <strong className="nb-bench-best">DeBERTa-v3-base (0.75644)</strong>
        </p>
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
        filename="03_model_experiments.py"
        rawData={projects}
      >
        <div className="nb-exp-list">
          {projects.map((p) => (
            <ProjectRunRow key={p.name} project={p} />
          ))}
        </div>
      </NotebookCell>
    </section>
  );
}
