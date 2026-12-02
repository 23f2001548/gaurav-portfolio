import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);

export default function EducationSection({ education, certifications }) {
  const cmdRef   = useRef(null);
  const titleRef = useRef(null);
  const listRef  = useRef(null);
  const certsRef = useRef(null);

  useEffect(() => {
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 82%",
      onEnter: () => {
        gsap.to(cmdRef.current,   { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" });
        gsap.to(titleRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", delay: 0.1 });
        gsap.to(listRef.current.children, {
          opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power3.out", delay: 0.3,
        });
      },
      once: true,
    });
    if (certsRef.current) {
      gsap.to(certsRef.current.children, {
        opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power3.out",
        scrollTrigger: { trigger: certsRef.current, start: "top 84%", once: true },
      });
    }
  }, []);

  return (
    <section id="education">
      <div className="pf-section">
        <div className="pf-section-cmd" ref={cmdRef}>
          <span className="t-user">gaurav</span>
          <span className="t-at">@</span>
          <span className="t-host">iitm</span>
          <span className="t-sep">:</span>
          <span className="t-path">~</span>
          <span className="t-dollar"> $ </span>
          <span className="t-cmd">cat education.md</span>
        </div>
        <h2 className="pf-section-title" ref={titleRef}>
          <span className="t-comment">// </span>education
        </h2>

        <div ref={listRef} className="pf-timeline">
          {education.map((edu, i) => (
            <div key={i} className="pf-timeline-item">
              <span className="pf-timeline-year">{edu.period}</span>
              <div>
                <h3 className="pf-timeline-title">{edu.degree}</h3>
                <p className="pf-timeline-sub">
                  {edu.institution}{edu.cgpa ? ` — CGPA ${edu.cgpa}` : ""}
                </p>
                {edu.coursework && (
                  <div className="pf-timeline-tags">
                    {edu.coursework.map(c => (
                      <span key={c} className="pf-timeline-tag">{c}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {certifications?.length > 0 && (
          <>
            <div
              style={{
                marginTop: 72, marginBottom: 16,
                fontSize: 12, color: "var(--t-comment)",
              }}
            >
              <span className="t-user">gaurav</span>
              <span className="t-at">@</span>
              <span className="t-host">iitm</span>
              <span className="t-sep">:</span>
              <span className="t-path">~</span>
              <span className="t-dollar"> $ </span>
              <span className="t-cmd">ls ~/certifications/</span>
            </div>
            <div ref={certsRef} className="pf-certs-grid">
              {certifications.map((cert, i) => (
                <div key={i} className="pf-cert-card">
                  <div className="pf-cert-card-inner">
                    <p className="pf-cert-title">{cert.title}</p>
                    <p className="pf-cert-issuer">{cert.issuer} · {cert.issued}</p>
                    <span className="pf-cert-grade">{cert.grade}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
