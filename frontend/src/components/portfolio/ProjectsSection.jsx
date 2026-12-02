import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

function ProjectCard({ project }) {
  return (
    <div className="project-card reveal">
      <div className="project-card-content">
        <h3 className="project-name">{project.name}</h3>
        <p className="project-desc">{project.description}</p>
        <ul className="project-highlights">
          {project.highlights.map((h, i) => <li key={i}>{h}</li>)}
        </ul>
        <div className="project-tech">
          {project.tech.map(t => <span key={t} className="tech-tag">{t}</span>)}
        </div>
        <div className="project-links">
          {project.links.github && (
            <a href={project.links.github} target="_blank" rel="noreferrer" className="project-link">
              ↗ GitHub
            </a>
          )}
          {project.links.live && (
            <a href={project.links.live} target="_blank" rel="noreferrer" className="project-link">
              ↗ Live
            </a>
          )}
          {project.links.model && (
            <a href={project.links.model} target="_blank" rel="noreferrer" className="project-link">
              ↗ Model
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProjectsSection({ projects }) {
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
    <section id="projects" ref={ref}>
      <div className="divider" />
      <div className="section">
        <p className="section-label reveal">Projects</p>
        <h2 className="section-title reveal">
          Things I've <span className="gradient-text">built</span>
        </h2>
        <div className="projects-grid">
          {projects.map(p => <ProjectCard key={p.name} project={p} />)}
        </div>
      </div>
    </section>
  );
}
