import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

const GROUP_LABELS = {
  languages:        "Languages",
  data_science_ml:  "Data Science & ML",
  web_development:  "Web Dev",
  databases_backend:"Databases",
  tools:            "Tools",
};

function Marquee({ items, reverse }) {
  const doubled = [...items, ...items, ...items, ...items];
  return (
    <div className="pf-skills-marquee-wrap">
      <div className="pf-skills-marquee">
        <div
          className="pf-skills-track"
          style={{ animationDirection: reverse ? "reverse" : "normal" }}
        >
          {doubled.map((item, i) => (
            <span key={i} className="pf-skill-item">{item}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SkillsSection({ skills }) {
  const cmdRef   = useRef(null);
  const titleRef = useRef(null);
  const gridRef  = useRef(null);

  const allSkills = Object.values(skills).flat();
  const half = Math.ceil(allSkills.length / 2);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 82%",
      onEnter: () => {
        gsap.to(cmdRef.current, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" });
        revealChars(chars, { duration: 0.9, stagger: 0.02, delay: 0.1 });
        gsap.to(gridRef.current.children, {
          opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: "power3.out", delay: 0.3,
        });
      },
      once: true,
    });
  }, []);

  return (
    <section id="skills">
      <div className="pf-section" style={{ paddingBottom: 60 }}>
        <div className="pf-section-cmd" ref={cmdRef}>
          <span className="t-user">gaurav</span>
          <span className="t-at">@</span>
          <span className="t-host">iitm</span>
          <span className="t-sep">:</span>
          <span className="t-path">~</span>
          <span className="t-dollar"> $ </span>
          <span className="t-cmd">pip list --format=columns</span>
        </div>
        <h2 className="pf-section-title" ref={titleRef}>
          What I know<span className="accent-dot">.</span>
        </h2>
      </div>
      <Marquee items={allSkills.slice(0, half)} reverse={false} />
      <Marquee items={allSkills.slice(half)}    reverse={true} />
      <div className="pf-section" style={{ paddingTop: 60 }}>
        <div ref={gridRef} className="pf-skills-grid">
          {Object.entries(skills).map(([key, tags]) => (
            <div key={key} className="pf-skill-cell">
              <p className="pf-skill-cell-name">{GROUP_LABELS[key] ?? key}</p>
              <div className="pf-skill-tags">
                {tags.map(t => <span key={t} className="pf-skill-tag">{t}</span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
