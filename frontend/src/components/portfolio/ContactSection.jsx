import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

export default function ContactSection({ links, onChat }) {
  const cmdRef   = useRef(null);
  const titleRef = useRef(null);
  const rowRef   = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 82%",
      onEnter: () => {
        gsap.to(cmdRef.current, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" });
        revealChars(chars, { duration: 1.0, stagger: 0.025, delay: 0.1 });
        gsap.to(rowRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", delay: 0.5 });
      },
      once: true,
    });
  }, []);

  return (
    <section id="contact">
      <div className="pf-contact-wrap">
        <div className="pf-section-cmd" ref={cmdRef} style={{ marginBottom: 24 }}>
          <span className="t-user">gaurav</span>
          <span className="t-at">@</span>
          <span className="t-host">iitm</span>
          <span className="t-sep">:</span>
          <span className="t-path">~</span>
          <span className="t-dollar"> $ </span>
          <span className="t-cmd">echo "Let's connect"</span>
        </div>
        <h2 className="pf-contact-title" ref={titleRef}>
          Let's talk<span className="accent-dot">.</span>
        </h2>
        <div
          ref={rowRef}
          className="pf-contact-row"
          style={{ opacity: 0, transform: "translateY(20px)" }}
        >
          <p className="pf-contact-sub">
            Open to data analyst and data science roles. Happy to chat about projects,
            opportunities, or just say hello.
          </p>
          <div className="pf-contact-links">
            <button className="pf-contact-link primary" onClick={onChat}>
              Chat with AI
            </button>
            <a href={`mailto:${links.email}`} className="pf-contact-link">
              Email
            </a>
            <a href={links.linkedin} target="_blank" rel="noreferrer" className="pf-contact-link">
              LinkedIn ↗
            </a>
            <a href={links.github} target="_blank" rel="noreferrer" className="pf-contact-link">
              GitHub ↗
            </a>
          </div>
        </div>
      </div>
      <footer className="pf-footer">
        <span>
          <span className="t-comment"># </span>© 2026 Gaurav Jha
        </span>
        <span className="t-comment">React + Three.js + GSAP</span>
      </footer>
    </section>
  );
}
