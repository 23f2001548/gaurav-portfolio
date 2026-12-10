import { useState } from "react";
import NotebookCell from "./NotebookCell";

const GROUP_LABELS = {
  data_science_ml:   "AI / ML & Data Science",
  languages:         "Languages",
  web_development:   "Web Development",
  databases_backend: "Databases & Backend",
  tools:             "Tooling & Infra",
};

function Marquee({ items, reverse }) {
  if (!items.length) return null;
  const repeated = [...items, ...items];
  return (
    <div className="nb-marquee-wrap" aria-hidden="true">
      <div className="nb-marquee">
        <div
          className={`nb-marquee-track${reverse ? " nb-marquee-track--reverse" : ""}`}
        >
          {repeated.map((item, i) => (
            <span key={i} className="nb-marquee-item">
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SkillsSection({ skills = {} }) {
  const [selectedGroup, setSelectedGroup] = useState("all");

  const entries = Object.entries(skills);
  const allSkills = entries.flatMap(([, list]) => list);
  const half = Math.ceil(allSkills.length / 2);

  const visibleEntries =
    selectedGroup === "all"
      ? entries
      : entries.filter(([key]) => key === selectedGroup);

  return (
    <section id="skills" className="nb-section">
      <NotebookCell
        id="04-skills"
        initialCount={4}
        initialDurationMs={31}
        filename="04_environment_stack.py"
        badge={`${allSkills.length} packages · cuda/cpu`}
        codeLines={[
          `env = inspect_environment(groups=${entries.length})`,
          `env.summary(highlight=["PyTorch", "TensorFlow", "Scikit-learn", "Python"])`,
        ]}
        rawData={skills}
      >
        <div className="nb-skills-head">
          <div>
            <h2 className="nb-section-heading">ML &amp; engineering stack</h2>
            <p className="nb-section-sub">
              Filter by layer to inspect frameworks, languages, and production backend tools.
            </p>
          </div>

          <div className="nb-filter-row" role="group" aria-label="Filter skill categories">
            <button
              type="button"
              className={`nb-filter-btn${selectedGroup === "all" ? " is-active" : ""}`}
              onClick={() => setSelectedGroup("all")}
              aria-pressed={selectedGroup === "all"}
            >
              All ({allSkills.length})
            </button>
            {entries.map(([key, tags]) => (
              <button
                key={key}
                type="button"
                className={`nb-filter-btn${selectedGroup === key ? " is-active" : ""}`}
                onClick={() => setSelectedGroup(key)}
                aria-pressed={selectedGroup === key}
              >
                {GROUP_LABELS[key] ?? key} ({tags.length})
              </button>
            ))}
          </div>
        </div>

        <div className="nb-marquee-band">
          <Marquee items={allSkills.slice(0, half)} reverse={false} />
          <Marquee items={allSkills.slice(half)} reverse={true} />
        </div>

        <div className="nb-skills-grid" data-group-count={visibleEntries.length}>
          {visibleEntries.map(([key, tags]) => (
            <div key={key} className="nb-skill-group">
              <div className="nb-skill-group-head">
                <h3 className="nb-skill-group-title">{GROUP_LABELS[key] ?? key}</h3>
                <span className="nb-skill-group-count">{tags.length}</span>
              </div>
              <div className="nb-skill-tags">
                {tags.map((t) => (
                  <span key={t} className="nb-skill-tag">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </NotebookCell>
    </section>
  );
}
