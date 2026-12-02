import { useEffect, useState } from "react";
import { API_BASE } from "./api";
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
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/profile`)
      .then(r => r.json())
      .then(setProfile)
      .catch(() => {});
  }, []);

  if (!profile) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "monospace", color: "var(--haze)" }}>
        Loading…
      </div>
    );
  }

  return (
    <>
      <NavBar onChat={() => setChatOpen(true)} />
      <main>
        <HeroSection profile={profile} onChat={() => setChatOpen(true)} />
        <AboutSection profile={profile} />
        <ProjectsSection projects={profile.projects} />
        <SkillsSection skills={profile.skills} />
        <EducationSection education={profile.education} certifications={profile.certifications} />
        <ContactSection links={profile.links} onChat={() => setChatOpen(true)} />
      </main>
      <ChatFAB onClick={() => setChatOpen(true)} />
      <ChatWidget open={chatOpen} onClose={() => setChatOpen(false)} profile={profile} />
    </>
  );
}
