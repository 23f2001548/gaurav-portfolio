import NotebookCell from "./NotebookCell";

export default function EducationSection({ education = [], certifications = [] }) {
  return (
    <section id="education" className="nb-section">
      <NotebookCell
        id="05-education"
        initialCount={5}
        initialDurationMs={19}
        filename="05_academic_credentials.py"
        badge="iitm · nptel"
        codeLines={[
          `degree = load_academic_record("IIT Madras")`,
          `certs = verify_nptel_credentials(count=${certifications.length})`,
        ]}
        rawData={{ education, certifications }}
      >
        <div className="nb-section-header">
          <h2 className="nb-section-heading">Academic foundation &amp; certifications</h2>
          <p className="nb-section-sub">
            Formal coursework in machine learning, deep learning, statistics, and systems.
          </p>
        </div>

        <div className="nb-edu-list">
          {education.map((edu, i) => (
            <div key={i} className="nb-edu-card">
              <div className="nb-edu-top">
                <div>
                  <h3 className="nb-edu-degree">{edu.degree}</h3>
                  <p className="nb-edu-inst">{edu.institution}</p>
                </div>
                <div className="nb-edu-badges">
                  <span className="nb-edu-period">{edu.period}</span>
                  {edu.cgpa && <span className="nb-edu-cgpa">CGPA {edu.cgpa}</span>}
                </div>
              </div>

              {edu.coursework?.length > 0 && (
                <div className="nb-coursework">
                  {edu.coursework.map((c) => (
                    <span key={c} className="nb-course-chip">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {certifications.length > 0 && (
          <div className="nb-certs-block">
            <h3 className="nb-certs-heading">NPTEL Honours &amp; Certifications</h3>
            <div className="nb-certs-grid">
              {certifications.map((cert, i) => (
                <div key={i} className="nb-cert-card">
                  <div className="nb-cert-top">
                    <span className="nb-cert-grade">{cert.grade}</span>
                    <span className="nb-cert-date">{cert.issued}</span>
                  </div>
                  <p className="nb-cert-title">{cert.title}</p>
                  <p className="nb-cert-issuer">{cert.issuer}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </NotebookCell>
    </section>
  );
}
