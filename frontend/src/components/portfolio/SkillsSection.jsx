import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const GROUP_LABELS = {
  languages: "Languages",
  data_science_ml: "Data Science & ML",
  web_development: "Web Development",
  databases_backend: "Databases & Backend",
  tools: "Tools & Platforms",
};

export default function SkillsSection({ skills }) {
  const ref = useRef(null);

  useEffect(() => {
    const els = ref.current.querySelectorAll(".reveal");
    gsap.to(els, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 75%" },
    });
  }, []);

  return (
    <section id="skills" ref={ref}>
      <div className="divider" />
      <div className="section">
        <p className="section-label reveal">Skills</p>
        <h2 className="section-title reveal">
          What I work <span className="gradient-text">with</span>
        </h2>
        <div className="skills-grid">
          {Object.entries(skills).map(([key, tags]) => (
            <div key={key} className="skill-group reveal">
              <p className="skill-group-name">{GROUP_LABELS[key] ?? key}</p>
              <div className="skill-tags">
                {tags.map(t => <span key={t} className="skill-tag">{t}</span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
