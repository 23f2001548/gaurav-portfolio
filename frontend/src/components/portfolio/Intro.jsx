import { useEffect, useRef } from "react";
import { gsap } from "gsap";

export default function Intro({ onDone }) {
  const ref = useRef(null);
  const textRef = useRef(null);
  const lineRef = useRef(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      onDone();
      return undefined;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        if (!ref.current) {
          onDone();
          return;
        }
        gsap.to(ref.current, {
          yPercent: -100,
          duration: 0.65,
          ease: "power4.inOut",
          onComplete: onDone,
        });
      },
    });

    tl.to(lineRef.current, { width: "100%", duration: 0.65, ease: "power3.inOut" }, 0)
      .to(textRef.current, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 0.1)
      .to(textRef.current, { opacity: 0.85, duration: 0.25 }, 0.75);

    return () => {
      tl.kill();
    };
  }, [onDone]);

  return (
    <div ref={ref} className="nb-intro" aria-hidden="true">
      <div className="nb-intro-inner">
        <p ref={textRef} className="nb-intro-text">
          <span className="nb-intro-file">gaurav_jha.ipynb</span>
          <span className="nb-intro-sub">Python 3.12 · PyTorch · Ready</span>
        </p>
        <div className="nb-intro-track">
          <div ref={lineRef} className="nb-intro-bar" />
        </div>
      </div>
    </div>
  );
}
