import { useEffect, useState } from "react";
import { gsap } from "gsap";

export default function NavBar({ onChat }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });

    // Animate in after intro
    gsap.fromTo(".pf-nav", { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.6, delay: 2.6, ease: "power3.out" });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className="pf-nav" style={{ opacity: 0 }}>
      <span className="pf-nav-logo">GJ</span>
      <ul className="pf-nav-links">
        {[["#about","About"],["#projects","Projects"],["#skills","Skills"],["#education","Education"],["#contact","Contact"]].map(([href, label]) => (
          <li key={href}><a href={href}>{label}</a></li>
        ))}
      </ul>
      <button className="pf-nav-cta" onClick={onChat}>Chat</button>
    </nav>
  );
}
