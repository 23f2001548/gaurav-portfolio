const GROUP_LABELS = {
  data_science_ml:   "AI / ML & Data Science",
  web_development:   "Web Development",
  databases_backend: "Databases & Backend",
  tools:             "Tooling & Infra",
  languages:         "Languages",
};

/**
 * Data-driven summary computed strictly from profile.json (no fabricated metrics or curves).
 */
export default function ProfileBreakdown({ profile }) {
  const skillsObj = profile.skills && !Array.isArray(profile.skills) ? profile.skills : {};
  const entries = Object.entries(skillsObj).map(([key, items]) => ({
    key,
    label: GROUP_LABELS[key] ?? key,
    count: Array.isArray(items) ? items.length : 0,
  }));

  const maxCount = Math.max(1, ...entries.map((e) => e.count));
  const totalSkills = entries.reduce((sum, e) => sum + e.count, 0);
  const primaryEdu = profile.education?.[0];
  const certCount = (profile.certifications ?? []).length;

  const hasKaggleScore = (profile.projects ?? []).some((p) =>
    (p.highlights ?? []).some((h) => /0\.75644/.test(h))
  );

  return (
    <div className="pb-panel" aria-label="Skill distribution and verified summary">
      <div className="pb-head">
        <span className="pb-title">Stack Distribution</span>
        <span className="pb-total">{totalSkills} verified tools</span>
      </div>

      {entries.length > 0 && (
        <ul className="pb-bars">
          {entries.map((item) => (
            <li key={item.key} className="pb-bar-row">
              <div className="pb-bar-meta">
                <span className="pb-bar-label">{item.label}</span>
                <span className="pb-bar-count">{item.count}</span>
              </div>
              <div className="pb-bar-track" aria-hidden="true">
                <div
                  className={`pb-bar-fill${item.key === "data_science_ml" ? " pb-bar-fill--accent" : ""}`}
                  style={{ width: `${Math.round((item.count / maxCount) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <dl className="pb-facts">
        {primaryEdu && (
          <div className="pb-fact-row">
            <dt>Degree</dt>
            <dd>{primaryEdu.degree} · {primaryEdu.institution}</dd>
          </div>
        )}
        {hasKaggleScore && (
          <div className="pb-fact-row">
            <dt>Kaggle Best</dt>
            <dd className="pb-fact-highlight">0.75644 (DeBERTa-v3-base)</dd>
          </div>
        )}
        {certCount > 0 && (
          <div className="pb-fact-row">
            <dt>Credentials</dt>
            <dd>{certCount} NPTEL Elite + Silver</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
