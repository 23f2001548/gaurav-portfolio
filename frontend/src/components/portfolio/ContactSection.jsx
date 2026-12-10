import NotebookCell from "./NotebookCell";

export default function ContactSection({ links = {}, onChat }) {
  return (
    <section id="contact" className="nb-section nb-section--contact">
      <NotebookCell
        id="06-contact"
        initialCount={6}
        initialDurationMs={9}
        filename="06_inference_endpoint.py"
        badge="status: available"
        codeLines={[
          `recruiter_agent.serve(candidate="Gaurav Jha", role_fit=["Data Science", "ML", "Data Analyst"])`,
        ]}
        rawData={links}
      >
        <div className="nb-contact-panel">
          <div className="nb-contact-copy">
            <h2 className="nb-contact-heading">
              Verify role fit or start a conversation.
            </h2>
            <p className="nb-contact-sub">
              Open to Data Analyst, Data Science, and Machine Learning roles. Use the AI
              assistant to match a job description against Gaurav&apos;s verified projects and
              skills, or reach out directly.
            </p>
          </div>

          <div className="nb-contact-actions">
            <button type="button" className="nb-cta-primary" onClick={onChat}>
              Ask Gaurav&apos;s AI
            </button>
            {links.email && (
              <a href={`mailto:${links.email}`} className="nb-cta-secondary">
                Email
              </a>
            )}
            {links.linkedin && (
              <a href={links.linkedin} target="_blank" rel="noreferrer" className="nb-cta-link">
                LinkedIn ↗
              </a>
            )}
            {links.github && (
              <a href={links.github} target="_blank" rel="noreferrer" className="nb-cta-link">
                GitHub ↗
              </a>
            )}
            {links.kaggle && (
              <a href={links.kaggle} target="_blank" rel="noreferrer" className="nb-cta-link">
                Kaggle ↗
              </a>
            )}
          </div>
        </div>
      </NotebookCell>

      <footer className="pf-footer nb-footer">
        <span>© 2026 Gaurav Jha · IIT Madras BS Data Science</span>
        <span className="nb-footer-stack">React · FastAPI · Interactive ML Notebook</span>
      </footer>
    </section>
  );
}
