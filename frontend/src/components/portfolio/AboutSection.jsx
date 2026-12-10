import NotebookCell from "./NotebookCell";
import { splitFirstSentence } from "./notebookUtils";

const LINKS = [
  { key: "linkedin",      label: "LinkedIn",      tag: "profile" },
  { key: "github",        label: "GitHub",        tag: "repositories" },
  { key: "kaggle",        label: "Kaggle",        tag: "competitions" },
  { key: "leetcode",      label: "LeetCode",      tag: "algorithms" },
  { key: "geeksforgeeks", label: "GeeksForGeeks", tag: "practice" },
  { key: "email",         label: "Email",         tag: "direct", isEmail: true },
];

export default function AboutSection({ profile }) {
  const summary = profile.summary ?? "";
  const [lead, rest] = splitFirstSentence(summary);
  const links = profile.links ?? {};

  return (
    <section id="about" className="nb-section">
      <NotebookCell
        id="02-about"
        initialCount={2}
        filename="02_research_summary.md"
        cellType="markdown"
        rawData={{ summary, location: profile.location, links }}
      >
        <div className="nb-about-grid">
          <div className="nb-about-prose">
            <p className="nb-about-lead">{lead}</p>
            {rest && <p className="nb-about-body">{rest}</p>}
          </div>

          <div className="nb-endpoints">
            <div className="nb-endpoints-head">
              <span>Verified profiles</span>
              <span className="nb-endpoints-count">{Object.keys(links).length} links</span>
            </div>
            <div className="nb-endpoints-list">
              {LINKS.filter(({ key }) => Boolean(links[key])).map(({ key, label, tag, isEmail }) => {
                const href = isEmail ? `mailto:${links[key]}` : links[key];
                return (
                  <a
                    key={key}
                    href={href}
                    target={isEmail ? undefined : "_blank"}
                    rel={isEmail ? undefined : "noreferrer"}
                    className="nb-endpoint-row"
                  >
                    <span className="nb-endpoint-name">{label}</span>
                    <span className="nb-endpoint-meta">
                      <span className="nb-endpoint-tag">{tag}</span>
                      <span className="nb-endpoint-arrow" aria-hidden="true">↗</span>
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </NotebookCell>
    </section>
  );
}
