import { useEffect, useState } from "react";

export default function NavBar({ onChat }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className={`nav${scrolled ? " scrolled" : ""}`}>
      <a href="#home" className="nav-logo">GJ</a>
      <ul className="nav-links">
        {[["#about","About"],["#projects","Projects"],["#skills","Skills"],["#education","Education"],["#contact","Contact"]].map(([href, label]) => (
          <li key={href}><a href={href}>{label}</a></li>
        ))}
      </ul>
      <button className="btn-primary" style={{ padding: "8px 20px", fontSize: 13 }} onClick={onChat}>
        Chat
      </button>
    </nav>
  );
}
