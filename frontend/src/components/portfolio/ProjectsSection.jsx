import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

function ProjectItem({ project, index }) {
  const ref = useRef(null);

  useEffect(() => {
    gsap.to(ref.current, {
      opacity: 1, y: 0, duration: 0.7, ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 85%", once: true },
    });
  }, []);

  return (
    <div
      ref={ref}
      className="pf-project-item"
      style={{ opacity: 0, transform: "translateY(32px)" }}
    >
      <span className="pf-project-num">0{index + 1}</span>
      <div className="pf-project-info">
        <h3 className="pf-project-name">{project.name}</h3>
        <p className="pf-project-desc">{project.description}</p>
        <ul className="pf-project-highlights">
          {project.highlights.map((h, i) => <li key={i}>{h}</li>)}
        </ul>
        <div className="pf-project-tech">
          {project.tech.map(t => <span key={t}>{t}</span>)}
        </div>
      </div>
      <div className="pf-project-links">
        {project.links.github && (
          <a href={project.links.github} target="_blank" rel="noreferrer" className="pf-project-link">
            GitHub ↗
          </a>
        )}
        {project.links.live && (
          <a href={project.links.live} target="_blank" rel="noreferrer" className="pf-project-link">
            Live ↗
          </a>
        )}
        {project.links.model && (
          <a href={project.links.model} target="_blank" rel="noreferrer" className="pf-project-link">
            Model ↗
          </a>
        )}
      </div>
    </div>
  );
}

export default function ProjectsSection({ projects }) {
  const titleRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 80%",
      onEnter: () => revealChars(chars, { duration: 1.0, stagger: 0.022 }),
      once: true,
    });
  }, []);

  return (
    <section id="projects">
      <div className="pf-section">
        <p className="pf-section-num">03 — Projects</p>
        <h2 className="pf-section-title" ref={titleRef}>Selected work<span className="accent-dot">.</span></h2>
        <div className="pf-projects-list">
          {projects.map((p, i) => <ProjectItem key={p.name} project={p} index={i} />)}
        </div>
      </div>
    </section>
  );
}
