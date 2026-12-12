import { Layout } from '../Layout.tsx';
import { Link } from '../router.tsx';
import { useAuth } from '../auth.tsx';

export function Landing() {
  const { user } = useAuth();
  return (
    <Layout>
      <section className="hero">
        <p className="eyebrow">A proposal, made with care</p>
        <h1>Make a little proposal website <em>that disappears on its own.</em></h1>
        <p className="lead">Pick a template, write it in your own words, add photos and music, then share a private link that expires in 1 to 24 hours. After that it is gone: link and files.</p>
        <div className="hero__cta">
          <Link to={user ? '/dashboard' : '/signup'} className="btn btn--primary btn--lg">{user ? 'Open my proposals' : 'Create yours — free'}</Link>
          <a href="/demo" className="btn btn--secondary btn--lg">See the demo</a>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="section-title">How it works</h2>
        <ol className="steps">
          <li><span>1</span><h3>Customise</h3><p>Names, words, colours, fonts, photos, music and the little bear mascot.</p></li>
          <li><span>2</span><h3>Preview</h3><p>See it exactly as they will, on a phone-sized screen, before anything is shared.</p></li>
          <li><span>3</span><h3>Share &amp; expire</h3><p>Publish a private link. You choose 1, 3, 6, 12 or 24 hours. You can revoke it any time.</p></li>
        </ol>
      </section>

      <section aria-labelledby="tpl">
        <h2 id="tpl" className="section-title">Templates</h2>
        <div className="card template-card">
          <img src="/assets/hearts.jpg" alt="" loading="lazy" width="160" height="160" />
          <div>
            <h3>Classic Interactive Proposal</h3>
            <p>A letter, a heart-catching game, a scratch card, a photo gallery, little notes and a gentle Yes / Maybe / No question — with a bear mascot who follows along.</p>
            <a href="/demo" className="btn btn--ghost">Try the demo</a>
          </div>
        </div>
      </section>

      <section className="trust" aria-labelledby="priv">
        <h2 id="priv" className="section-title">Private by design</h2>
        <ul>
          <li>Links use long random tokens and are marked noindex, so search engines skip them.</li>
          <li>Expiry is enforced by the server clock, not by your browser.</li>
          <li>Photos and music live in private storage and are only served through a live link.</li>
        </ul>
      </section>
    </Layout>
  );
}
