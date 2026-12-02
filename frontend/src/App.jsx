import { useCallback, useEffect, useRef, useState } from "react";
import { LazyMotion, m } from "framer-motion";
import { getProfile } from "./api.js";
import { usePreferences } from "./hooks/usePreferences.js";
import { useServerWake } from "./hooks/useServerWake.js";
import ChatWindow from "./components/ChatWindow.jsx";
import EffectsToggle from "./components/EffectsToggle.jsx";
import Hero from "./components/Hero.jsx";
import ServerWakeNotice from "./components/ServerWakeNotice.jsx";
import Sidebar from "./components/Sidebar.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import "./styles/shell.css";

const loadFeatures = () => import("./motionFeatures.js").then((mod) => mod.default);

export default function App() {
  const prefs = usePreferences();
  const { phase, retry: retryServer } = useServerWake();
  const [profile, setProfile] = useState(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const chatRef = useRef(null);
  const latest = useRef(0);

  const loadProfile = useCallback(() => {
    const request = ++latest.current;
    setProfileFailed(false);
    getProfile().then(
      (p) => request === latest.current && setProfile(p),
      () => request === latest.current && setProfileFailed(true),
    );
  }, []);

  // The profile is requested once the server has answered (or the wait budget is
  // spent), not in parallel with the probes: against a sleeping server a parallel
  // request would fail or hang and then need a second attempt anyway.
  useEffect(() => {
    if (phase === "up" || phase === "down") loadProfile();
  }, [phase, loadProfile]);

  useEffect(() => () => void latest.current++, []);

  const startChatting = () => {
    const composer = chatRef.current?.querySelector("textarea");
    chatRef.current?.scrollIntoView?.({ block: "start" });
    composer?.focus();
  };

  return (
    <LazyMotion features={loadFeatures} strict>
      <m.div className="shell" data-shell>
        <header className="shell__header">
          <div className="shell__prefs" role="group" aria-label="Preferences">
            <ThemeToggle theme={prefs.theme} onChange={prefs.setTheme} />
            <EffectsToggle
              reduced={prefs.reducedEffects}
              osReduced={prefs.osReducedMotion}
              onChange={prefs.setReducedEffects}
            />
          </div>
        </header>
        <div className="shell__body">
          <Sidebar profile={profile} />
          <main className="shell__main">
            <Hero profile={profile} reducedEffects={prefs.reducedEffects} onStart={startChatting} />
            <ServerWakeNotice phase={phase} onRetry={retryServer} />
            {profileFailed && (
              <div className="notice" role="alert">
                <p className="notice__text">
                  Could not load the profile. The chat still works; names and links will appear once it loads.
                </p>
                <button type="button" className="toggle" onClick={loadProfile}>
                  Retry
                </button>
              </div>
            )}
            <div className="shell__chat" ref={chatRef}>
              <ChatWindow profile={profile} />
            </div>
          </main>
        </div>
      </m.div>
    </LazyMotion>
  );
}
