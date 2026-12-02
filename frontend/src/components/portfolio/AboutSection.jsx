import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords, revealChars } from "../../lib/splitText";

gsap.registerPlugin(ScrollTrigger);

const LINKS = [
  { key: "linkedin",     label: "LinkedIn" },
  { key: "github",       label: "GitHub" },
  { key: "kaggle",       label: "Kaggle" },
  { key: "leetcode",     label: "LeetCode" },
  { key: "geeksforgeeks",label: "GeeksForGeeks" },
  { key: "email",        label: "Email", isEmail: true },
];

export default function AboutSection({ profile }) {
  const cmdRef   = useRef(null);
  const titleRef = useRef(null);
  const bioRef   = useRef(null);
  const linksRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(titleRef.current);
    ScrollTrigger.create({
      trigger: titleRef.current,
      start: "top 82%",
      onEnter: () => {
        gsap.to(cmdRef.current,   { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" });
        revealChars(chars,        { duration: 0.9, stagger: 0.02, delay: 0.1 });
        gsap.to(bioRef.current,   { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", delay: 0.3 });
        gsap.to(linksRef.current.children, {
          opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: "power3.out", delay: 0.4,
        });
      },
      once: true,
    });
  }, []);

  return (
    <section id="about">
      <div className="pf-section">
        <div className="pf-section-cmd" ref={cmdRef}>
          <span className="t-user">gaurav</span>
          <span className="t-at">@</span>
          <span className="t-host">iitm</span>
          <span className="t-sep">:</span>
          <span className="t-path">~</span>
          <span className="t-dollar"> $ </span>
          <span className="t-cmd">cat about.txt</span>
        </div>
        <h2 className="pf-section-title" ref={titleRef}>
          Who I am<span className="accent-dot">.</span>
        </h2>
        <div className="pf-about-grid">
          <div
            ref={bioRef}
            style={{ opacity: 0, transform: "translateY(20px)" }}
          >
            <div className="pf-about-file">
              <div className="pf-about-file-header">
                <span className="t-path">~/about.txt</span>
                <span>readonly</span>
              </div>
              <p className="pf-about-bio">
                <strong>{profile.summary.split(".")[0]}.</strong>
                {profile.summary.slice(profile.summary.indexOf(".") + 1)}
              </p>
            </div>
          </div>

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
                  style={{ opacity: 0, transform: "translateY(14px)" }}
                >
                  <span>
                    <span className="t-comment">→ </span>
                    {label}
                  </span>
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
