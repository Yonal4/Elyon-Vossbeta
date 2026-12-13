import { Link } from 'react-router-dom';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { ErrorState, GridSkeleton, ProductCard } from '@/components/ui/Common';
import { ArrowIcon } from '@/components/ui/Icons';

export default function Home() {
  const collections = useAsync(() => services.products.listCollections(), []);
  const featured = useAsync(() => services.products.list({ sort: 'newest', pageSize: 8 }), []);
  const limited = useAsync(() => services.products.list({ limitedOnly: true, pageSize: 4 }), []);

  const hero = collections.data?.find((c) => c.featured) ?? collections.data?.[0];
  const second = collections.data?.[1];

  return (
    <div className="page page--flush">
      <section className="hero">
        <div className="hero__media" style={{ backgroundImage: hero ? `url("${hero.heroImage.url}")` : undefined }} />
        <div className="hero__shade" />
        <div className="hero__scroll">Scroll</div>
        <div className="hero__content">
          <div>
            <p className="eyebrow" style={{ marginBottom: 24, animation: 'fadein 1.4s var(--ease) 0.3s both' }}>{hero?.season ?? 'Winter 2026'}</p>
            <h1 className="display hero__title"><span>{hero?.name ?? 'Monolith'}</span><span className="italic">Collection</span></h1>
          </div>
          <div className="hero__meta stack gap-24">
            <p style={{ fontSize: 14 }}>{hero?.description ?? 'Architectural silhouettes in deep black.'}</p>
            <div className="row gap-16" style={{ flexWrap: 'wrap' }}>
              <Link to={hero ? `/collections/${hero.slug}` : '/collections'} className="btn btn--light">Discover</Link>
              <Link to="/shop" className="btn btn--outline-light">Shop all</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee__track">
          {Array.from({ length: 2 }).flatMap((_, k) => ['Numbered limited editions', 'Made in small ateliers', 'Designed in Paris', 'Winter 2026', 'Worn for decades'].map((t, i) => <span key={`${k}-${i}`}>{t}</span>))}
        </div>
      </div>

      <section className="section container">
        <div className="head-row reveal">
          <div><p className="eyebrow muted">New arrivals</p><h2 className="h1 mt-8">The new <span className="italic">season</span></h2></div>
          <Link to="/shop?sort=newest" className="link">Shop all <ArrowIcon /></Link>
        </div>
        {featured.loading ? <GridSkeleton n={8} /> : featured.error ? <ErrorState message={featured.error} onRetry={featured.reload} /> : (
          <div className="grid">{featured.data!.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
        )}
      </section>

      {second && (
        <section className="split">
          <div className="split__media reveal" style={{ backgroundImage: `url("${second.heroImage.url}")` }} role="img" aria-label={second.heroImage.alt} />
          <div className="split__copy dark">
            <p className="eyebrow muted reveal">{second.season}</p>
            <h2 className="h1 reveal" style={{ ['--d' as string]: '100ms' }}>{second.name}</h2>
            <p className="lead reveal muted" style={{ ['--d' as string]: '200ms', maxWidth: 480 }}>{second.description}</p>
            <div className="reveal" style={{ ['--d' as string]: '300ms' }}><Link to={`/collections/${second.slug}`} className="btn btn--outline-light">Explore {second.name}</Link></div>
          </div>
        </section>
      )}

      <section className="section container">
        <div className="head-row reveal">
          <div><p className="eyebrow muted">Numbered editions</p><h2 className="h1 mt-8">Made in <span className="italic">small numbers</span></h2></div>
          <Link to="/shop?limited=1" className="link">All limited editions <ArrowIcon /></Link>
        </div>
        {limited.loading ? <GridSkeleton n={4} /> : limited.error ? <ErrorState message={limited.error} onRetry={limited.reload} /> : (
          <div className="grid">{limited.data!.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
        )}
      </section>

      <section className="container" style={{ paddingBottom: 'clamp(72px, 10vw, 160px)' }}>
        <div className="head-row reveal"><h2 className="h1">Collections</h2><Link to="/collections" className="link">View all <ArrowIcon /></Link></div>
        <div className="tiles">
          {collections.data?.slice(0, 3).map((c, i) => (
            <Link key={c.id} to={`/collections/${c.slug}`} className="tile reveal" style={{ ['--d' as string]: `${i * 100}ms` }}>
              <div className="tile__bg" style={{ backgroundImage: `url("${c.heroImage.url}")` }} />
              <div className="tile__shade" />
              <div className="tile__text"><div><p className="eyebrow">{c.season}</p><p className="h2">{c.name}</p></div><ArrowIcon /></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section dark center">
        <div className="container stack gap-32" style={{ alignItems: 'center' }}>
          <p className="eyebrow muted reveal">The Maison</p>
          <p className="h1 reveal" style={{ maxWidth: 1000 }}>Clothing designed to outlast the season, <span className="italic">and the conversation.</span></p>
          <Link to="/about" className="btn btn--outline-light reveal">Our philosophy</Link>
        </div>
      </section>
    </div>
  );
}
