import styles from './AboutView.module.css';

interface Social {
  platform: string;
  handle: string;
  initial: string;
  /** Link shown under the handle; omitted for platforms with no profile URL. */
  url?: string;
  linkLabel: string;
}

const socials: Social[] = [
  { platform: 'Twitter / X', handle: '@ArikAhnaf1', initial: 'X', url: 'https://x.com/ArikAhnaf1', linkLabel: 'x.com/ArikAhnaf1' },
  { platform: 'Discord', handle: 'rand0m_pers0n', initial: 'D', linkLabel: 'Add me by username' },
  {
    platform: 'Instagram',
    handle: '@itseraxx1',
    initial: 'I',
    url: 'https://instagram.com/itseraxx1',
    linkLabel: 'instagram.com/itseraxx1',
  },
  {
    platform: 'YouTube',
    handle: '@itsErax1',
    initial: 'Y',
    url: 'https://youtube.com/@itsErax1',
    linkLabel: 'youtube.com/@itsErax1',
  },
];

/** About page from the FigCraft "About Page" frame: the story card and social links. */
export function AboutView() {
  return (
    <div className={styles.content}>
      <header className={styles.pageHeader}>
        <h1 className={styles.title}>About WebStats</h1>
        <p className={styles.subtitle}>The story behind the extension.</p>
      </header>

      <section className={styles.story}>
        <h2 className={styles.heading}>Why I built it</h2>
        <p className={styles.paragraph}>
          WebStats started as a self-development project. I built it mostly for myself, to see where my time online
          actually goes and to help me browse with more intention.
        </p>
        <p className={styles.paragraph}>
          Once it became useful in my own day-to-day, I decided to make it public, so anyone who wants the same clarity
          about their browsing can use it too.
        </p>
        <p className={styles.paragraph}>The extension is vibe coded with Claude Opus.</p>
      </section>

      <section>
        <header className={styles.socialsHeader}>
          <h2 className={styles.heading}>Find me online</h2>
          <p className={styles.subtitle}>Say hi, share feedback or follow along.</p>
        </header>
        <ul className={styles.cards}>
          {socials.map((s) => (
            <li key={s.platform} className={styles.card}>
              <span className={styles.platform}>{s.platform}</span>
              <span className={styles.handle}>{s.handle}</span>
              {s.url ? (
                <a className={styles.link} href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.linkLabel} ↗
                </a>
              ) : (
                <span className={styles.note}>{s.linkLabel}</span>
              )}
              <span className={styles.badge} aria-hidden="true">
                {s.initial}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
