import { Link } from 'react-router-dom';
import { copy } from '../content/copy';

/** Overview for the researchers (/onderzoek). Participants start the study flow at /. */
export function HomePage() {
  return (
    <section className="home">
      <h1>{copy.home.title}</h1>
      <p>{copy.home.intro}</p>
      <ul className="home__links">
        <li>
          <Link to="/">/</Link>
          <span>{copy.home.study}</span>
        </li>
        <li>
          <Link to="/live">/live</Link>
          <span>{copy.home.live}</span>
        </li>
        <li>
          <Link to="/static">/static</Link>
          <span>{copy.home.static}</span>
        </li>
      </ul>
    </section>
  );
}
