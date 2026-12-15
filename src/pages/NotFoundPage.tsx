import { Link } from 'react-router-dom';
import { copy } from '../content/copy';

export function NotFoundPage() {
  return (
    <section className="home">
      <p>{copy.notFound}</p>
      <Link to="/">{copy.notFoundHome}</Link>
    </section>
  );
}
