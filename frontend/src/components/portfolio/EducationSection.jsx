import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function EducationSection({ education, certifications }) {
  const ref = useRef(null);

  useEffect(() => {
    const els = ref.current.querySelectorAll(".reveal");
    gsap.to(els, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.1,
      ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 75%" },
    });
  }, []);

  return (
    <section id="education" ref={ref}>
      <div className="divider" />
      <div className="section">
        <p className="section-label reveal">Education</p>
        <h2 className="section-title reveal">
          Where I've <span className="gradient-text">learned</span>
        </h2>

        <div className="timeline">
          {education.map((edu, i) => (
            <div key={i} className="timeline-item reveal">
              <p className="timeline-period">{edu.period}</p>
              <h3 className="timeline-title">{edu.degree}</h3>
              <p className="timeline-sub">{edu.institution}{edu.cgpa ? ` · CGPA ${edu.cgpa}` : ""}</p>
              {edu.coursework && (
                <div className="timeline-tags">
                  {edu.coursework.map(c => <span key={c} className="timeline-tag">{c}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>

        {certifications?.length > 0 && (
          <>
            <p className="section-label reveal" style={{ marginTop: 64 }}>Certifications</p>
            <div className="certs-grid">
              {certifications.map((cert, i) => (
                <div key={i} className="cert-card reveal">
                  <p className="cert-title">{cert.title}</p>
                  <p className="cert-issuer">{cert.issuer} · {cert.issued}</p>
                  <span className="cert-grade">{cert.grade}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
