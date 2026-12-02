import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

const LINKS = [
  { key: "linkedin", label: "LinkedIn" },
  { key: "github", label: "GitHub" },
  { key: "kaggle", label: "Kaggle" },
  { key: "leetcode", label: "LeetCode" },
  { key: "geeksforgeeks", label: "GeeksForGeeks" },
  { key: "email", label: "Email", isEmail: true },
];

export default function AboutSection({ profile }) {
  const titleRef = useRef(null);
  const bioRef = useRef(null);
  const linksRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    const st = ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 80%",
      onEnter: () => {
        revealChars(chars, { duration: 1.0, stagger: 0.022 });
        gsap.to(bioRef.current, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", delay: 0.3 });
        gsap.to(linksRef.current.children, {
          opacity: 1, y: 0, duration: 0.6, stagger: 0.07, ease: "power3.out", delay: 0.4,
        });
      },
      once: true,
    });
    return () => st.kill();
  }, []);

  return (
    <section id="about">
      <div className="pf-section">
        <p className="pf-section-num">02 — About</p>
        <h2 className="pf-section-title" ref={titleRef}>Who I am<span className="accent-dot">.</span></h2>
        <div className="pf-about-grid">
          <p
            ref={bioRef}
            className="pf-about-bio"
            style={{ opacity: 0, transform: "translateY(24px)" }}
          >
            <strong>{profile.summary.split(".")[0]}.</strong>
            {profile.summary.slice(profile.summary.indexOf(".") + 1)}
          </p>
          <div ref={linksRef} className="pf-about-links">
            {LINKS.map(({ key, label, isEmail }) => {
              const href = isEmail ? `mailto:${profile.links[key]}` : profile.links[key];
              return (
                <a
                  key={key}
                  href={href}
                  target={isEmail ? undefined : "_blank"}
                  rel="noreferrer"
                  className="pf-about-link"
                  style={{ opacity: 0, transform: "translateY(16px)" }}
                >
                  <span>{label}</span>
                  <span className="pf-about-link-arrow">↗</span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
