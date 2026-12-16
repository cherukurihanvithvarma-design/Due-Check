import { Link, NavLink, Route, Routes } from 'react-router-dom';
import AssignmentDetail from './pages/AssignmentDetail.jsx';
import AssignmentForm from './pages/AssignmentForm.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ExtensionInfo from './pages/ExtensionInfo.jsx';
import FlaggedMail from './pages/FlaggedMail.jsx';

export default function App() {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand">Assignment Tracker</Link>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/flagged">Flagged mail</NavLink>
          <NavLink to="/extension">Extension</NavLink>
        </nav>
      </header>
      <main id="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          {/* The key makes "new" and "edit" separate forms, so no values carry over. */}
          <Route path="/assignments/new" element={<AssignmentForm key="new" />} />
          <Route path="/assignments/:id" element={<AssignmentDetail />} />
          <Route path="/assignments/:id/edit" element={<AssignmentForm key="edit" />} />
          <Route path="/flagged" element={<FlaggedMail />} />
          <Route path="/extension" element={<ExtensionInfo />} />
          <Route path="*" element={<p className="state">Page not found. <Link to="/">Go to the dashboard</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
