import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const LINK_ICONS = {
  linkedin: "in",
  github: "gh",
  kaggle: "kg",
  leetcode: "lc",
  geeksforgeeks: "gfg",
  email: "@",
};

const LINK_LABELS = {
  linkedin: "LinkedIn",
  github: "GitHub",
  kaggle: "Kaggle",
  leetcode: "LeetCode",
  geeksforgeeks: "GeeksForGeeks",
  email: "Email",
};

export default function AboutSection({ profile }) {
  const ref = useRef(null);

  useEffect(() => {
    const els = ref.current.querySelectorAll(".reveal");
    gsap.to(els, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: "power3.out",
      scrollTrigger: { trigger: ref.current, start: "top 75%" },
    });
  }, []);

  const links = profile.links;

  return (
    <section id="about" ref={ref}>
      <div className="section">
        <p className="section-label reveal">About</p>
        <h2 className="section-title reveal">
          Building things that<br /><span className="gradient-text">matter</span>
        </h2>
        <div className="about-grid">
          <p className="about-bio reveal">
            {profile.summary.split(". ").map((sentence, i) => (
              <span key={i}>
                {i === 0 ? <strong>{sentence}.</strong> : ` ${sentence}${sentence.endsWith(".") ? "" : "."}`}
              </span>
            ))}
          </p>
          <div className="about-links reveal">
            {Object.entries(links).map(([key, value]) => (
              <a
                key={key}
                href={key === "email" ? `mailto:${value}` : value}
                target={key !== "email" ? "_blank" : undefined}
                rel="noreferrer"
                className="about-link"
              >
                <span className="about-link-icon" style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
                  {LINK_ICONS[key] ?? key.slice(0, 2)}
                </span>
                <span>{LINK_LABELS[key] ?? key}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
