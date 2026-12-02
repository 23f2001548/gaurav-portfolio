import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import ParticleCanvas from "./ParticleCanvas";

export default function HeroSection({ profile, onChat }) {
  const eyebrowRef = useRef(null);
  const nameRef = useRef(null);
  const headlineRef = useRef(null);
  const actionsRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const tl = gsap.timeline({ delay: 0.2 });
    tl.to(eyebrowRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" })
      .to(nameRef.current, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, "-=0.3")
      .to(headlineRef.current, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, "-=0.4")
      .to(actionsRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, "-=0.3")
      .to(scrollRef.current, { opacity: 1, duration: 0.5 }, "-=0.2");
  }, []);

  return (
    <section id="home">
      <ParticleCanvas />
      <div className="hero">
        <p className="hero-eyebrow" ref={eyebrowRef} style={{ transform: "translateY(20px)" }}>
          {profile.location} · Available for opportunities
        </p>
        <h1 className="hero-name" ref={nameRef} style={{ transform: "translateY(30px)" }}>
          {profile.name.split(" ").map((word, i) => (
            <span key={i} style={{ display: "block" }}>
              {i === 1 ? <span className="gradient-text">{word}</span> : word}
            </span>
          ))}
        </h1>
        <p className="hero-headline" ref={headlineRef} style={{ transform: "translateY(20px)" }}>
          {profile.headline}
        </p>
        <div className="hero-actions" ref={actionsRef} style={{ transform: "translateY(20px)" }}>
          <button className="btn-primary" onClick={onChat}>
            Chat with me
          </button>
          <a href="#projects" className="btn-secondary">
            View projects
          </a>
          <a href={profile.links.github} target="_blank" rel="noreferrer" className="btn-secondary">
            GitHub
          </a>
        </div>
        <div className="hero-scroll" ref={scrollRef}>
          <div className="hero-scroll-line" />
          <span>Scroll to explore</span>
        </div>
      </div>
    </section>
  );
}
