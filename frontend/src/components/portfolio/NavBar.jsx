import { useEffect, useState } from "react";
import { NOTEBOOK_SECTIONS, useNotebookKernel } from "./NotebookContext";

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function NavBar({ onChat, theme = "dark", onToggleTheme }) {
  const kernel = useNotebookKernel();
  const [activeId, setActiveId] = useState("#home");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });

    let observer;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.find((e) => e.isIntersecting);
          if (visible?.target?.id) {
            setActiveId(`#${visible.target.id}`);
          }
        },
        { rootMargin: "-30% 0px -55% 0px" }
      );
      NOTEBOOK_SECTIONS.forEach(({ anchor }) => {
        const el = document.getElementById(anchor);
        if (el) observer.observe(el);
      });
    }

    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      observer?.disconnect();
    };
  }, []);

  const isBusy = kernel?.kernelBusy ?? false;
  const executedCount = kernel?.executedCount ?? 1;
  const totalCells = kernel?.totalCells ?? NOTEBOOK_SECTIONS.length;

  const handleLinkClick = (href) => {
    setActiveId(href);
    setMenuOpen(false);
  };

  return (
    <nav
      className={`nb-toolbar${scrolled ? " is-scrolled" : ""}`}
      aria-label="Notebook navigation"
    >
      <div className="nb-toolbar-left">
        <a href="#home" className="nb-brand" onClick={() => handleLinkClick("#home")}>
          <span className="nb-brand-mark" aria-hidden="true">◈</span>
          <span className="nb-brand-name">gaurav_jha.ipynb</span>
        </a>
        <span className={`nb-kernel-pill${isBusy ? " is-busy" : ""}`} role="status" aria-live="polite">
          <span className="nb-kernel-dot" aria-hidden="true" />
          <span className="nb-kernel-state">
            {isBusy ? "Running..." : `${executedCount}/${totalCells} open`}
          </span>
        </span>
      </div>

      <ul className="nb-nav-links">
        {NOTEBOOK_SECTIONS.map(({ id, anchor, num, shortTitle, title }) => {
          const href = `#${anchor}`;
          const done = kernel?.cells?.[id]?.executed;
          return (
            <li key={href}>
              <a
                href={href}
                className={activeId === href ? "is-active" : undefined}
                onClick={() => handleLinkClick(href)}
              >
                <span className="nb-nav-num">{num}.</span> {shortTitle ?? title}
                {done && <span className="nb-nav-check" aria-hidden="true">✓</span>}
              </a>
            </li>
          );
        })}
      </ul>

      <div className="nb-toolbar-actions">
        <button
          type="button"
          className="nb-nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="nb-mobile-nav"
          aria-label="Toggle notebook outline"
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? "Close" : "Outline"}
        </button>
        {kernel && (
          <button
            type="button"
            className="nb-toolbar-runall"
            onClick={kernel.runAll}
            disabled={isBusy}
          >
            <span aria-hidden="true">▶</span> Run All
          </button>
        )}
        <button
          type="button"
          className="nb-theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>
        <button type="button" className="nb-toolbar-cta" onClick={onChat}>
          Ask AI
        </button>
      </div>

      {menuOpen && (
        <div id="nb-mobile-nav" className="nb-mobile-drawer">
          <ul className="nb-mobile-links">
            {NOTEBOOK_SECTIONS.map(({ id, anchor, num, title }) => {
              const href = `#${anchor}`;
              const done = kernel?.cells?.[id]?.executed;
              return (
                <li key={href}>
                  <a
                    href={href}
                    className={activeId === href ? "is-active" : undefined}
                    onClick={() => handleLinkClick(href)}
                  >
                    <span>{num}. {title}</span>
                    <span className={`nb-mobile-dot${done ? " is-done" : ""}`} aria-hidden="true">
                      {done ? "✓" : "○"}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="nb-mobile-theme-toggle"
            onClick={() => { onToggleTheme?.(); setMenuOpen(false); }}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </div>
      )}
    </nav>
  );
}
