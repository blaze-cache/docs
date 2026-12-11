import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import DocsPage from "./components/DocsPage"

/**
 * Vite emits the site under `/docs/` (a GitHub Pages project site) and the dev server
 * honours the same base, so strip the trailing slash to get the router's basename.
 */
const basename = import.meta.env.BASE_URL.replace(/\/+$/, "") || "/"

/**
 * `/` documents the current stable release (0.5.0), `/0.4.0` and `/0.3.0` the archived
 * stable lines and `/0.2.5` the archived 0.2 line. `/beta` (alias `/rc`) documented the
 * 0.5 prerelease line and was retired when 0.5.0 went stable — it returns with the next
 * prerelease (0.6.0-beta) — and `*` sends any unknown path back to the stable docs.
 *
 * Each DocsPage carries a key so switching releases remounts the page: the scroll spy,
 * the active nav item and the document title are all rebuilt from scratch.
 */
export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/" element={<DocsPage key="stable" release="stable" />} />
        <Route path="/0.4.0" element={<DocsPage key="previous" release="previous" />} />
        <Route path="/0.3.0" element={<DocsPage key="older" release="older" />} />
        <Route path="/0.2.5" element={<DocsPage key="legacy" release="legacy" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
