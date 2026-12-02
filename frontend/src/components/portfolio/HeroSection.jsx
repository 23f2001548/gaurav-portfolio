import { useEffect, useRef } from "react";
import { gsap } from "gsap";

function Prompt({ path, cmd }) {
  return (
    <span>
      <span className="t-user">gaurav</span>
      <span className="t-at">@</span>
      <span className="t-host">iitm</span>
      <span className="t-sep">:</span>
      <span className="t-path">{path}</span>
      <span className="t-dollar"> $ </span>
      {cmd && <span className="t-cmd">{cmd}</span>}
    </span>
  );
}

export default function HeroSection({ profile, onChat, mouse }) {
  const nameRef   = useRef(null);
  const jsonRef   = useRef(null);
  const skillsRef = useRef(null);

  useEffect(() => {
    const chars = nameRef.current.querySelectorAll(".char");
    gsap.to(chars,             { opacity: 1, stagger: 0.055, duration: 0.01, delay: 2.8 });
    gsap.to(jsonRef.current,   { opacity: 1, duration: 0.5, delay: 3.5 });
    gsap.to(skillsRef.current, { opacity: 1, duration: 0.5, delay: 3.9 });
  }, []);

  const flatSkills =
    typeof profile.skills === "object" && !Array.isArray(profile.skills)
      ? Object.values(profile.skills).flat()
      : (profile.skills ?? []);

  const cgpa = profile.education?.[0]?.cgpa ?? "7.5";

  return (
    <section id="home" className="pf-hero">
      <div className="pf-hero-left">
        <div className="term-window pf-hero-terminal">
          <div className="term-titlebar">
            <span className="term-dot term-dot--r" />
            <span className="term-dot term-dot--y" />
            <span className="term-dot term-dot--g" />
            <span className="term-title-text">gaurav@iitm: ~</span>
          </div>

          <div className="term-body">
            <div><Prompt path="~" cmd="whoami" /></div>
            <div className="pf-hero-name" ref={nameRef} aria-label={profile.name}>
              {profile.name.split("").map((c, i) => (
                <span key={i} className="char">{c === " " ? " " : c}</span>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <Prompt path="~" cmd="cat profile.json" />
            </div>
            <div ref={jsonRef} style={{ opacity: 0 }} className="pf-hero-json">
              <div className="t-muted">{"{"}</div>
              <div className="pf-hero-json-row">
                <span className="t-key">"role"</span>
                <span className="t-muted">: </span>
                <span className="t-str">"Data Science &amp; ML"</span>
                <span className="t-muted">,</span>
              </div>
              <div className="pf-hero-json-row">
                <span className="t-key">"institution"</span>
                <span className="t-muted">: </span>
                <span className="t-str">"IIT Madras"</span>
                <span className="t-muted">,</span>
              </div>
              <div className="pf-hero-json-row">
                <span className="t-key">"cgpa"</span>
                <span className="t-muted">: </span>
                <span className="t-num">{cgpa}</span>
                <span className="t-muted">,</span>
              </div>
              <div className="pf-hero-json-row">
                <span className="t-key">"status"</span>
                <span className="t-muted">: </span>
                <span className="t-green">"Available"</span>
              </div>
              <div className="t-muted">{"}"}</div>
            </div>

            <div ref={skillsRef} style={{ opacity: 0, marginTop: 14 }}>
              <div><Prompt path="~" cmd="ls ~/skills | head -8" /></div>
              <div style={{ color: "var(--t-muted)", marginTop: 2, lineHeight: 1.7 }}>
                {flatSkills.slice(0, 8).join("  ")}
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <Prompt path="~" cmd="" />
              <span className="t-cursor" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
