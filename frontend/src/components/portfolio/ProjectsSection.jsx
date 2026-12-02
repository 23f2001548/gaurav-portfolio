import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

const PERMS = ["drwxr-xr-x", "drwxr-xr-x", "drwxr-xr-x"];

function ProjectItem({ project, index }) {
  const ref = useRef(null);

  useEffect(() => {
    gsap.to(ref.current, {
      opacity: 1, y: 0, duration: 0.6, ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 86%", once: true },
    });
  }, []);

  return (
    <div ref={ref} className="pf-project-item">
      <div className="pf-project-ls">
        <span className="pf-project-perms">{PERMS[index % PERMS.length]}</span>
        <span className="pf-project-num">0{index + 1}</span>
        <span className="t-comment">gaurav  iitm</span>
      </div>
      <h3 className="pf-project-name">{project.name}</h3>
      <p className="pf-project-desc">{project.description}</p>
      <ul className="pf-project-highlights">
        {project.highlights.map((h, i) => <li key={i}>{h}</li>)}
      </ul>
      <div className="pf-project-tech">
        {project.tech.map(t => <span key={t}>{t}</span>)}
      </div>
      <div className="pf-project-links">
        {project.links.github && (
          <a href={project.links.github} target="_blank" rel="noreferrer" className="pf-project-link">
            github ↗
          </a>
        )}
        {project.links.live && (
          <a href={project.links.live} target="_blank" rel="noreferrer" className="pf-project-link">
            live ↗
          </a>
        )}
        {project.links.model && (
          <a href={project.links.model} target="_blank" rel="noreferrer" className="pf-project-link">
            model ↗
          </a>
        )}
      </div>
    </div>
  );
}

export default function ProjectsSection({ projects }) {
  const cmdRef   = useRef(null);
  const titleRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 82%",
      onEnter: () => {
        gsap.to(cmdRef.current, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" });
        revealChars(chars, { duration: 0.9, stagger: 0.02, delay: 0.1 });
      },
      once: true,
    });
  }, []);

  return (
    <section id="projects">
      <div className="pf-section">
        <div className="pf-section-cmd" ref={cmdRef}>
          <span className="t-user">gaurav</span>
          <span className="t-at">@</span>
          <span className="t-host">iitm</span>
          <span className="t-sep">:</span>
          <span className="t-path">~</span>
          <span className="t-dollar"> $ </span>
          <span className="t-cmd">ls -la ~/projects/</span>
        </div>
        <h2 className="pf-section-title" ref={titleRef}>
          Selected work<span className="accent-dot">.</span>
        </h2>
        <div className="pf-projects-list">
          {projects.map((p, i) => (
            <ProjectItem key={p.name} project={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
