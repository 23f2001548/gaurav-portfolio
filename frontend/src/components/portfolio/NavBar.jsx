import { useEffect, useState } from "react";
import { NOTEBOOK_SECTIONS, useNotebookKernel } from "./NotebookContext";

export default function NavBar({ onChat }) {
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
          <span className="nb-kernel-label">Python 3.12 · PyTorch</span>
          <span className="nb-kernel-state">
            {isBusy ? "Busy" : `Ready (${executedCount}/${totalCells})`}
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
        </div>
      )}
    </nav>
  );
}
