import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function ContactSection({ links, onChat }) {
  const ref = useRef(null);

  useEffect(() => {
    const els = ref.current.querySelectorAll(".reveal");
    gsap.to(els, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 80%" },
    });
  }, []);

  return (
    <section id="contact" ref={ref}>
      <div className="divider" />
      <div className="contact-section">
        <p className="section-label reveal">Contact</p>
        <h2 className="contact-title reveal">
          Let's <span className="gradient-text">connect</span>
        </h2>
        <p className="contact-sub reveal">
          Open to data analyst and data science roles. Feel free to reach out or just chat with my AI — it knows everything about me.
        </p>
        <div className="contact-links reveal">
          <button className="btn-primary" onClick={onChat}>
            Chat with my AI
          </button>
          <a href={`mailto:${links.email}`} className="btn-secondary">
            Send email
          </a>
          <a href={links.linkedin} target="_blank" rel="noreferrer" className="btn-secondary">
            LinkedIn
          </a>
        </div>
      </div>
    </section>
  );
}
