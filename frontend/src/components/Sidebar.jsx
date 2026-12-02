// Display names for link keys the profile is known to use. Any other key is
// capitalised as-is, so a new link in the profile appears without a code change.
const LABELS = {
  github: "GitHub",
  linkedin: "LinkedIn",
  leetcode: "LeetCode",
  geeksforgeeks: "GeeksforGeeks",
  kaggle: "Kaggle",
  email: "Email",
};

const label = (key) => LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
const hrefFor = (key, value) => (key === "email" && !/^mailto:/i.test(value) ? `mailto:${value}` : value);

export default function Sidebar({ profile }) {
  const links = Object.entries(profile?.links ?? {}).filter(([, v]) => typeof v === "string" && v);
  return (
    <aside className="sidebar" aria-label="Profile">
      {profile && (
        <>
          <div className="sidebar__card">
            <p className="sidebar__name">{profile.name}</p>
            {profile.headline && <p className="sidebar__line text-secondary">{profile.headline}</p>}
            {profile.location && <p className="sidebar__line text-secondary">{profile.location}</p>}
          </div>
          {links.length > 0 && (
            <nav aria-label="Profile links">
              <ul className="sidebar__links">
                {links.map(([key, value]) => {
                  const href = hrefFor(key, value);
                  const external = !/^mailto:/i.test(href);
                  return (
                    <li key={key}>
                      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {label(key)}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </>
      )}
    </aside>
  );
}
