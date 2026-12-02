import HeroScene from "./HeroScene";

// Card gradient themes
const GRADIENTS = [
  "linear-gradient(135deg, #1a0a2e 0%, #0d1f2d 100%)",
  "linear-gradient(135deg, #0d1f2d 0%, #0a2a1a 100%)",
  "linear-gradient(135deg, #2a0d1a 0%, #1a1a0d 100%)",
  "linear-gradient(135deg, #0d0d2a 0%, #1a0d2a 100%)",
];

function getInitials(name = "") {
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getUniqueTags(projects = []) {
  const seen = new Set();
  const tags = [];
  for (const p of projects) {
    for (const t of p.tech_stack ?? []) {
      if (!seen.has(t)) { seen.add(t); tags.push(t); }
    }
  }
  return tags;
}

// skills may be an array OR an object of { category: string[] }
function flattenSkills(skills) {
  if (!skills) return [];
  if (Array.isArray(skills)) return skills;
  return Object.values(skills).flat();
}

export default function HeroSection({ profile, onChat, mouse }) {
  const initials   = getInitials(profile.name);
  const uniqueTags = getUniqueTags(profile.projects);
  const counter    = `0${Math.min(profile.projects?.length ?? 0, 9)}`;
  const flatSkills = flattenSkills(profile.skills);

  function onMouseMove(e) {
    if (mouse?.current) {
      mouse.current.x = (e.clientX / window.innerWidth)  * 2 - 1;
      mouse.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }
  }

  return (
    <section id="home" className="pf-hero axon-hero" onMouseMove={onMouseMove}>
      <HeroScene mouse={mouse} />

      {/* AXON UI overlay */}
      <div className="axon-ui">

        {/* Brand — top left */}
        <div className="axon-brand">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18.5" stroke="white" strokeWidth="1.6" />
            <polygon
              points="20,8 21.8,17.2 28.3,11.7 22.8,18.2 32,20 22.8,21.8 28.3,28.3 21.8,22.8 20,32 18.2,22.8 11.7,28.3 17.2,21.8 8,20 17.2,18.2 11.7,11.7 18.2,17.2"
              fill="white"
            />
          </svg>
          <div>
            <div className="axon-brand-name">{initials}</div>
            <div className="axon-brand-sub">Portfolio</div>
          </div>
        </div>

        {/* Counter — top right */}
        <div className="axon-counter">{counter}</div>

        {/* Tags */}
        <div className="axon-tags">
          <span className="axon-chip axon-chip--active">All</span>
          {uniqueTags.slice(0, 7).map((tag) => (
            <span key={tag} className="axon-chip">{tag}</span>
          ))}
        </div>

        {/* Card list — left column */}
        <div className="axon-list">
          {(profile.projects ?? []).slice(0, 4).map((p, i) => (
            <div className="axon-card" key={i}>
              <div
                className="axon-thumb"
                style={{ background: GRADIENTS[i % GRADIENTS.length] }}
              />
              <div className="axon-meta">
                <div>
                  <div>{p.name}</div>
                  <div className="axon-muted">
                    {(p.tech_stack ?? p.highlights ?? []).slice(0, 2).join(" / ")}
                  </div>
                </div>
                <div className="axon-muted" style={{ textAlign: "right" }}>
                  <div>0{i + 1}</div>
                  <div>Project</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Text / bio column — right */}
        <div className="axon-about">
          <div className="axon-block">
            <h2 className="axon-heading">[info]</h2>
            <p>{profile.bio || profile.headline}</p>
          </div>

          <div className="axon-block">
            <h2 className="axon-heading">[stack]</h2>
            <ul>
              {flatSkills.slice(0, 6).map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>

          <div className="axon-block">
            <h2 className="axon-heading">[connect]</h2>
            {profile.links?.github && (
              <a href={profile.links.github} className="axon-link" target="_blank" rel="noreferrer">
                Github →
              </a>
            )}
            {profile.links?.linkedin && (
              <a href={profile.links.linkedin} className="axon-link" target="_blank" rel="noreferrer">
                LinkedIn →
              </a>
            )}
            {profile.links?.email && (
              <a href={`mailto:${profile.links.email}`} className="axon-link">
                Mail →
              </a>
            )}
            <button className="axon-link" onClick={onChat}>
              Chat with AI →
            </button>
          </div>
        </div>

      </div>
    </section>
  );
}
