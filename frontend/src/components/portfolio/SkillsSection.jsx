import { useState } from "react";
import NotebookCell from "./NotebookCell";

const GROUP_LABELS = {
  data_science_ml:   "AI / ML & Data Science",
  languages:         "Languages",
  web_development:   "Web Development",
  databases_backend: "Databases & Backend",
  tools:             "Tooling & Infra",
};

export default function SkillsSection({ skills = {} }) {
  const [selectedGroup, setSelectedGroup] = useState("all");

  const entries = Object.entries(skills);
  const allSkills = entries.flatMap(([, list]) => list);

  const visibleEntries =
    selectedGroup === "all"
      ? entries
      : entries.filter(([key]) => key === selectedGroup);

  return (
    <section id="skills" className="nb-section">
      <NotebookCell
        id="04-skills"
        initialCount={4}
        filename="04_environment_stack.py"
        rawData={skills}
      >
        <div className="nb-skills-head">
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
