import { useEffect, useRef, useState } from "react";
import Lenis from "@studio-freight/lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { API_BASE } from "./api";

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

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const [profile, setProfile] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const mouse = useRef({ x: 0, y: 0 });

  // Smooth scroll
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.08, smooth: true });
    const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    return () => { lenis.destroy(); };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/profile`)
      .then(r => r.json())
      .then(setProfile)
      .catch(() => {});
  }, []);

  const openChat = () => setChatOpen(true);

  if (!profile) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "monospace", fontSize: 12, letterSpacing: "0.2em",
        textTransform: "uppercase", color: "rgba(255,255,255,0.2)", background: "#060810",
      }}>
        Loading
      </div>
    );
  }

  return (
    <>
      <CustomCursor />
      {!introDone && <Intro onDone={() => setIntroDone(true)} />}
      <NavBar onChat={openChat} />
      <main>
        <HeroSection profile={profile} onChat={openChat} mouse={mouse} />
        <AboutSection profile={profile} />
        <ProjectsSection projects={profile.projects} />
        <SkillsSection skills={profile.skills} />
        <EducationSection education={profile.education} certifications={profile.certifications} />
        <ContactSection links={profile.links} onChat={openChat} />
      </main>
      <ChatFAB onClick={openChat} />
      <ChatWidget open={chatOpen} onClose={() => setChatOpen(false)} profile={profile} />
    </>
  );
}
