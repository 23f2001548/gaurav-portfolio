import { useEffect, useState } from "react";
import { gsap } from "gsap";

export default function NavBar({ onChat }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });

    gsap.fromTo(
      ".pf-nav",
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.5, delay: 2.6, ease: "power3.out" }
    );

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className="pf-nav" style={{ opacity: 0 }}>
      <span className="pf-nav-logo">
        <span className="t-user">gaurav</span>
        <span className="t-at">@</span>
        <span className="t-host">iitm</span>
        <span className="t-sep">:</span>
        <span className="t-path">~</span>
        <span className="t-comment"> $</span>
      </span>
      <ul className="pf-nav-links">
        {[
          ["#about",     "about"],
          ["#projects",  "projects"],
          ["#skills",    "skills"],
          ["#education", "education"],
          ["#contact",   "contact"],
        ].map(([href, label]) => (
          <li key={href}><a href={href}>{label}</a></li>
        ))}
      </ul>
      <button className="pf-nav-cta" onClick={onChat}>chat</button>
    </nav>
  );
}
