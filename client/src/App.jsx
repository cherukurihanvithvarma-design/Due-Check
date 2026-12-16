import { Link, NavLink, Route, Routes } from 'react-router-dom';
import ExtensionInfo from './pages/ExtensionInfo.jsx';
import Home from './pages/Home.jsx';
import MailDetail from './pages/MailDetail.jsx';

export default function App() {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand">Due Diary</Link>
        <nav>
          <NavLink to="/" end>My mail</NavLink>
          <NavLink to="/extension">Extension</NavLink>
        </nav>
      </header>
      <main id="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/mails/:id" element={<MailDetail />} />
          <Route path="/extension" element={<ExtensionInfo />} />
          <Route path="*" element={<p className="state">Page not found. <Link to="/">Go to your mail</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
