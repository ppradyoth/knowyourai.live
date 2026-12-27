import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { countVisit } from "../lib/visits";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => countVisit(pathname), [pathname]);
  return (
    <div className="site-shell">
      <Navbar />
      <main className="site-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
