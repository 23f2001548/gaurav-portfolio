import NotebookCell from "./NotebookCell";
import ModelTelemetryCanvas from "./ModelTelemetryCanvas";
import { splitFirstSentence } from "./notebookUtils";

export default function HeroSection({ profile, onChat }) {
  const skillsObj = profile.skills ?? {};
  const flatSkills =
    typeof skillsObj === "object" && !Array.isArray(skillsObj)
      ? Object.values(skillsObj).flat()
      : Array.isArray(skillsObj)
        ? skillsObj
        : [];

  const primaryEdu = profile.education?.[0];
  const cgpa = primaryEdu?.cgpa;
  const projectCount = (profile.projects ?? []).length;
  const certCount = (profile.certifications ?? []).length;

  const mlProjects = (profile.projects ?? []).filter((p) =>
    /pytorch|deberta|kaggle|nlp|ml/i.test(`${p.description ?? ""} ${(p.tech ?? []).join(" ")}`)
  );

  const metrics = [
    cgpa ? { label: "IITM CGPA", value: String(cgpa), tone: "cyan" } : null,
    mlProjects.length > 0
      ? { label: "Kaggle Best", value: "0.75644", tone: "emerald" }
      : null,
    { label: "Deployed Builds", value: String(projectCount).padStart(2, "0"), tone: "ember" },
    certCount > 0
      ? { label: "NPTEL Silver", value: String(certCount).padStart(2, "0"), tone: "neutral" }
      : { label: "Core Stack", value: String(flatSkills.length).padStart(2, "0"), tone: "neutral" },
  ].filter(Boolean);

  const codeLines = [
    `candidate = load_profile("${profile.name.toLowerCase().replace(/\s+/g, "_")}")`,
    `focus = ["Machine Learning", "Deep Learning", "NLP", "Full-Stack Data Apps"]`,
    `candidate.inspect(mode="recruiter_eval")`,
  ];

  const heroRaw = {
    name: profile.name,
    headline: profile.headline,
    location: profile.location,
    institution: primaryEdu?.institution,
    cgpa,
    projects_count: projectCount,
    skills_count: flatSkills.length,
  };

  return (
    <section id="home" className="nb-section nb-section--hero">
      <NotebookCell
        id="01-hero"
        initialCount={1}
        initialDurationMs={42}
        filename="01_candidate_profile.py"
        badge="torch.float32 · eval"
        codeLines={codeLines}
        rawData={heroRaw}
      >
        {(cell) => (
          <div className="nb-hero-grid">
            <div className="nb-hero-copy">
              <div className="nb-status-chip">
                <span className="nb-status-dot" aria-hidden="true" />
                <span>Available for Data Analyst, Data Science &amp; ML Roles</span>
              </div>

              <h1 className="nb-hero-name">{profile.name}</h1>

              <p className="nb-hero-headline">
                {profile.headline ?? "Aspiring Data Analyst / Data Scientist"}
                {primaryEdu?.institution ? ` · ${primaryEdu.institution}` : ""}
              </p>

              <p className="nb-hero-pitch">
                {profile.summary
                  ? splitFirstSentence(profile.summary)[0]
                  : "Building end-to-end machine learning models, NLP pipelines, and full-stack data products."}
              </p>

              <div className="nb-metric-strip" aria-label="Candidate highlights">
                {metrics.map((m) => (
                  <div key={m.label} className={`nb-metric-item nb-metric-item--${m.tone}`}>
                    <span className="nb-metric-val">{m.value}</span>
                    <span className="nb-metric-label">{m.label}</span>
                  </div>
                ))}
              </div>

              <div className="nb-hero-actions">
                <button type="button" className="nb-cta-primary" onClick={onChat}>
                  Ask Gaurav&apos;s AI
                </button>
                <a href="#projects" className="nb-cta-secondary">
                  View Experiments
                </a>
                {profile.links?.github && (
                  <a
                    href={profile.links.github}
                    target="_blank"
                    rel="noreferrer"
                    className="nb-cta-link"
                  >
                    GitHub ↗
                  </a>
                )}
                {profile.links?.kaggle && (
                  <a
                    href={profile.links.kaggle}
                    target="_blank"
                    rel="noreferrer"
                    className="nb-cta-link"
                  >
                    Kaggle ↗
                  </a>
                )}
              </div>
            </div>

            <div className="nb-hero-viz">
              <ModelTelemetryCanvas runNonce={cell.runNonce} />
            </div>
          </div>
        )}
      </NotebookCell>
    </section>
  );
}
