import { useCallback, useEffect, useRef, useState } from "react";
import Lenis from "@studio-freight/lenis";
import { gsap } from "gsap";
import { getProfile } from "./api";

import { NotebookProvider } from "./components/portfolio/NotebookContext";
import NotebookOutline from "./components/portfolio/NotebookOutline";
import CustomCursor from "./components/portfolio/CustomCursor";
import Intro from "./components/portfolio/Intro";
import NavBar from "./components/portfolio/NavBar";
import HeroSection from "./components/portfolio/HeroSection";
import AboutSection from "./components/portfolio/AboutSection";
import ProjectsSection from "./components/portfolio/ProjectsSection";
import SkillsSection from "./components/portfolio/SkillsSection";
import EducationSection from "./components/portfolio/EducationSection";
import ContactSection from "./components/portfolio/ContactSection";
import ChatWidget, { ChatFAB } from "./components/portfolio/ChatWidget";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/portfolio.css";

export default function App() {
  const [profile, setProfile] = useState(null);
  const [loadState, setLoadState] = useState("loading"); // loading | waking | error | ready
  const [attempt, setAttempt] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const mouse = useRef({ x: 0, y: 0 });
  const lenisRef = useRef(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof ResizeObserver === "undefined") return undefined;

    const lenis = new Lenis({ lerp: 0.08, smooth: true });
    lenisRef.current = lenis;
    let rafId;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const onTick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);

    return () => {
      lenisRef.current = null;
      cancelAnimationFrame(rafId);
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  // Lock background page & Lenis smooth scroll while chat modal is open
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (chatOpen) {
      lenisRef.current?.stop();
      document.documentElement.classList.add("nb-modal-open");
      document.body.style.overflow = "hidden";
    } else {
      lenisRef.current?.start();
      document.documentElement.classList.remove("nb-modal-open");
      document.body.style.overflow = "";
    }
    return () => {
      lenisRef.current?.start();
      document.documentElement.classList.remove("nb-modal-open");
      document.body.style.overflow = "";
    };
  }, [chatOpen]);

  useEffect(() => {
    let active = true;
    let retryTimer;
    const wakeTimer = setTimeout(() => {
      if (active) setLoadState((s) => (s === "loading" ? "waking" : s));
    }, 2200);

    const load = async (retriesLeft = 2) => {
      try {
        const data = await getProfile();
        if (!active) return;
        clearTimeout(wakeTimer);
        setProfile(data);
        setLoadState("ready");
      } catch {
        if (!active) return;
        if (retriesLeft > 0) {
          setLoadState("waking");
          retryTimer = setTimeout(() => load(retriesLeft - 1), 3000);
        } else {
          clearTimeout(wakeTimer);
          setLoadState("error");
        }
      }
    };

    setLoadState("loading");
    load();

    return () => {
      active = false;
      clearTimeout(wakeTimer);
      clearTimeout(retryTimer);
    };
  }, [attempt]);

  const openChat = useCallback(() => setChatOpen(true), []);

  if (!profile) {
    return (
      <div className="nb-boot-loader" role="status" aria-live="polite">
        <div className="nb-boot-card">
          <div className="nb-boot-line">
            <span className="nb-boot-dot" aria-hidden="true" />
            <span>
              {loadState === "error"
                ? "Could not reach the portfolio backend."
                : loadState === "waking"
                  ? "Waking server up (Render free tier cold start takes ~45s)..."
                  : "Initializing ML notebook kernel..."}
            </span>
          </div>
          {loadState === "error" && (
            <button
              type="button"
              className="nb-boot-retry"
              onClick={() => setAttempt((a) => a + 1)}
            >
              Retry Connection
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <NotebookProvider>
      <a href="#main-content" className="skip-link">
        Skip to notebook
      </a>
      <CustomCursor />
      {!introDone && <Intro onDone={() => setIntroDone(true)} />}
      <NavBar onChat={openChat} />
      <div className="nb-workspace">
        <NotebookOutline />
        <main id="main-content" className="nb-notebook">
          <HeroSection profile={profile} onChat={openChat} mouse={mouse} />
          <AboutSection profile={profile} />
          <ProjectsSection projects={profile.projects ?? []} />
          <SkillsSection skills={profile.skills ?? {}} />
          <EducationSection
            education={profile.education ?? []}
            certifications={profile.certifications ?? []}
          />
          <ContactSection links={profile.links ?? {}} onChat={openChat} />
        </main>
      </div>
      <ChatFAB onClick={openChat} />
      <ChatWidget open={chatOpen} onClose={() => setChatOpen(false)} profile={profile} />
    </NotebookProvider>
  );
}
