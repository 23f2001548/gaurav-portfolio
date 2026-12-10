import NotebookCell from "./NotebookCell";
import ProfileBreakdown from "./ProfileBreakdown";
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
  const projectCount = (profile.projects ?? []).length;
  const certCount = (profile.certifications ?? []).length;

  const mlProjects = (profile.projects ?? []).filter((p) =>
    /pytorch|deberta|kaggle|nlp|ml/i.test(`${p.description ?? ""} ${(p.tech ?? []).join(" ")}`)
  );

  const metrics = [
    mlProjects.length > 0
      ? { label: "Kaggle Best", value: "0.75644", tone: "emerald" }
      : null,
    { label: "Projects", value: String(projectCount).padStart(2, "0"), tone: "ember" },
    { label: "Core Stack", value: String(flatSkills.length).padStart(2, "0"), tone: "cyan" },
    certCount > 0
      ? { label: "NPTEL Silver", value: String(certCount).padStart(2, "0"), tone: "neutral" }
      : null,
  ].filter(Boolean);

  const heroRaw = {
    name: profile.name,
    headline: profile.headline,
    location: profile.location,
    institution: primaryEdu?.institution,
    projects_count: projectCount,
    skills_count: flatSkills.length,
    certifications_count: certCount,
  };

  return (
    <section id="home" className="nb-section nb-section--hero">
      <NotebookCell
        id="01-hero"
        initialCount={1}
        filename="01_candidate_profile.py"
        rawData={heroRaw}
      >
        <div className="nb-hero-grid">
          <div className="nb-hero-copy">
            <p className="nb-availability">
              Open to Data Analyst, Data Science &amp; ML roles
            </p>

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
            <ProfileBreakdown profile={profile} />
          </div>
        </div>
      </NotebookCell>
    </section>
  );
}
