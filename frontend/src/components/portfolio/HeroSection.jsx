import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { splitWords, revealChars } from "../../lib/splitText";
import HeroScene from "./HeroScene";

export default function HeroSection({ profile, onChat, mouse }) {
  const nameRef = useRef(null);
  const roleRef = useRef(null);
  const ctaRef = useRef(null);
  const rightRef = useRef(null);

  useEffect(() => {
    const chars = splitWords(nameRef.current);
    const roleSpan = roleRef.current.querySelector("span");

    const tl = gsap.timeline({ delay: 0.1 });
    tl.add(revealChars(chars, { duration: 1.1, stagger: 0.018 }))
      .to(roleSpan, { y: 0, duration: 0.7, ease: "power3.out" }, "-=0.6")
      .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, "-=0.4")
      .to(rightRef.current, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, "-=0.4");
  }, []);

  const onMouseMove = (e) => {
    const { innerWidth, innerHeight } = window;
    mouse.current = {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: -(e.clientY / innerHeight) * 2 + 1,
    };
  };

  return (
    <section id="home" className="pf-hero" onMouseMove={onMouseMove}>
      <HeroScene mouse={mouse} />
      <div className="pf-hero-content">
        <div className="pf-hero-left">
          <h1 className="pf-hero-name" ref={nameRef}>{profile.name}</h1>
          <p className="pf-hero-role" ref={roleRef}>
            <span style={{ display: "inline-block", transform: "translateY(100%)" }}>
              {profile.headline}
            </span>
          </p>
          <button
            ref={ctaRef}
            className="pf-hero-cta"
            onClick={onChat}
            style={{ marginTop: 32, display: "block" }}
          >
            Chat with my AI
          </button>
        </div>
        <div
          ref={rightRef}
          className="pf-hero-right"
          style={{ opacity: 0, transform: "translateY(20px)" }}
        >
          <span className="pf-hero-location">{profile.location}</span>
          <div className="pf-hero-scroll">
            <div className="pf-hero-scroll-line" />
            scroll
          </div>
          <span className="pf-hero-index">01 / 06</span>
        </div>
      </div>
    </section>
  );
}
