import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

export default function EducationSection({ education, certifications }) {
  const titleRef = useRef(null);
  const listRef = useRef(null);
  const certsRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 80%",
      onEnter: () => {
        revealChars(chars, { duration: 1.0, stagger: 0.022 });
        gsap.to(listRef.current.children, {
          opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: "power3.out", delay: 0.3,
        });
      },
      once: true,
    });
    if (certsRef.current) {
      gsap.to(certsRef.current.children, {
        opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: "power3.out",
        scrollTrigger: { trigger: certsRef.current, start: "top 80%", once: true },
      });
    }
  }, []);

  return (
    <section id="education">
      <div className="pf-section">
        <p className="pf-section-num">05 — Education</p>
        <h2 className="pf-section-title" ref={titleRef}>Background<span className="accent-dot">.</span></h2>
        <div ref={listRef} className="pf-timeline">
          {education.map((edu, i) => (
            <div key={i} className="pf-timeline-item" style={{ opacity: 0, transform: "translateY(24px)" }}>
              <span className="pf-timeline-year">{edu.period}</span>
              <div>
                <h3 className="pf-timeline-title">{edu.degree}</h3>
                <p className="pf-timeline-sub">
                  {edu.institution}{edu.cgpa ? ` — CGPA ${edu.cgpa}` : ""}
                </p>
                {edu.coursework && (
                  <div className="pf-timeline-tags">
                    {edu.coursework.map(c => <span key={c} className="pf-timeline-tag">{c}</span>)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {certifications?.length > 0 && (
          <>
            <p className="pf-section-num" style={{ marginTop: 80 }}>Certifications</p>
            <div ref={certsRef} className="pf-certs-grid">
              {certifications.map((cert, i) => (
                <div key={i} className="pf-cert-card" style={{ opacity: 0, transform: "translateY(20px)" }}>
                  <p className="pf-cert-title">{cert.title}</p>
                  <p className="pf-cert-issuer">{cert.issuer} · {cert.issued}</p>
                  <span className="pf-cert-grade">{cert.grade}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
