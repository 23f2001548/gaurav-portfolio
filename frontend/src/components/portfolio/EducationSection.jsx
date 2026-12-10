import NotebookCell from "./NotebookCell";

export default function EducationSection({ education = [], certifications = [] }) {
  const sanitizedEducation = education.map(({ cgpa: _cgpa, ...rest }) => rest);

  return (
    <section id="education" className="nb-section">
      <NotebookCell
        id="05-education"
        initialCount={5}
        filename="05_academic_credentials.py"
        rawData={{ education: sanitizedEducation, certifications }}
      >
        <div className="nb-edu-list">
          {sanitizedEducation.map((edu, i) => (
            <div key={i} className="nb-edu-row">
              <div className="nb-edu-top">
                <div>
                  <h3 className="nb-edu-degree">{edu.degree}</h3>
                  <p className="nb-edu-inst">{edu.institution}</p>
                </div>
                <span className="nb-edu-period">{edu.period}</span>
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
                <div key={i} className="nb-cert-row">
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
