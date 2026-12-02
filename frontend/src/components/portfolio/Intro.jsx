import { useEffect, useRef } from "react";
import { gsap } from "gsap";

const style = {
  position: "fixed", inset: 0, background: "#060810",
  zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center",
  pointerEvents: "none",
};

const textStyle = {
  fontSize: "clamp(14px, 2vw, 18px)",
  letterSpacing: "0.3em",
  textTransform: "uppercase",
  color: "rgba(255,255,255,0.7)",
  fontFamily: "'Space Grotesk', system-ui, sans-serif",
  overflow: "hidden",
};

const lineStyle = {
  position: "absolute", bottom: 0, left: 0,
  height: "1px", width: 0, background: "rgba(255,255,255,0.15)",
};

export default function Intro({ onDone }) {
  const ref = useRef(null);
  const textRef = useRef(null);
  const lineRef = useRef(null);

  useEffect(() => {
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.to(ref.current, {
          yPercent: -100, duration: 0.9, ease: "power4.inOut",
          onComplete: onDone,
        });
      },
    });

    tl.to(lineRef.current, { width: "100%", duration: 1.2, ease: "power3.inOut" }, 0)
      .to(textRef.current, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, 0.4)
      .to(textRef.current, { opacity: 0, duration: 0.4 }, 1.6)
      .to({}, { duration: 0.3 }); // pause before wipe
  }, [onDone]);

  return (
    <div ref={ref} style={style}>
      <div style={{ position: "relative", padding: "0 40px 20px" }}>
        <p ref={textRef} style={{ ...textStyle, opacity: 0, transform: "translateY(20px)" }}>
          Gaurav Jha
        </p>
        <div ref={lineRef} style={lineStyle} />
      </div>
    </div>
  );
}
