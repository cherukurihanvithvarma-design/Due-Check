import { Link, NavLink, Route, Routes } from 'react-router-dom';
import ExtensionInfo from './pages/ExtensionInfo.jsx';
import Flagged from './pages/Flagged.jsx';
import MailDetail from './pages/MailDetail.jsx';
import Teach from './pages/Teach.jsx';

export default function App() {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand">Due Check</Link>
        <nav>
          <NavLink to="/" end>Flagged</NavLink>
          <NavLink to="/teach">Teach</NavLink>
          <NavLink to="/extension">Extension</NavLink>
          <a href="https://mail.google.com/mail/u/0/#inbox">Back to Gmail</a>
        </nav>
      </header>
      <main id="content">
        <Routes>
          <Route path="/" element={<Flagged />} />
          <Route path="/teach" element={<Teach />} />
          <Route path="/mails/:id" element={<MailDetail />} />
          <Route path="/extension" element={<ExtensionInfo />} />
          <Route path="*" element={<p className="state">Page not found. <Link to="/">Go to flagged mail</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
