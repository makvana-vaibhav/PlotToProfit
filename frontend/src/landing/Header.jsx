import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Logo from "../components/Logo.jsx";

// The sections under the story, in the order of the page: [id, the name in the menu]
export const SECTIONS = [["land", "Land"], ["floors", "Floors"], ["model", "3D and blueprint"], ["approvals", "Approvals"], ["people", "Logins"], ["cost", "Cost"]];

// The bar on top. It stays on the screen, above everything else on the page (z-index in landing.css), so its
// links can always be pressed. A line under the links moves to the section that is being read.
// On a phone the links are in a menu that opens over the page.
// The links are ordinary #links: the browser scrolls, smoothly (landing.css), to just under this bar.
export default function Header({ top }) {
  const here = useSectionInView();
  const navRef = useRef(null), lineRef = useRef(null), menuRef = useRef(null);

  // The line is 100px wide and only moved and stretched, which costs the browser nothing
  useLayoutEffect(() => {
    const place = () => {
      const link = navRef.current.querySelector(".here"), line = lineRef.current;
      if (link?.offsetWidth) line.style.transform = `translateX(${link.offsetLeft}px) scaleX(${link.offsetWidth / 100})`;
      line.classList.toggle("on", Boolean(link));
    };
    place();
    const sizes = new ResizeObserver(place); // also when the font arrives
    sizes.observe(navRef.current);
    return () => sizes.disconnect();
  }, [here]);

  return (
    <header className="lp-top">
      <div className="lp-top-in">
        <Logo to="/" label="PlotToProfit home" />
        <nav ref={navRef} className="lp-nav" aria-label="On this page">
          {SECTIONS.map(([id, name]) => <a key={id} href={"#" + id} className={id === here ? "here" : ""} aria-current={id === here ? "true" : undefined}>{name}</a>)}
          <i ref={lineRef} className="lp-nav-line" aria-hidden="true" />
        </nav>
        <Link to={top.to} className="btn btn-light lp-top-btn">{top.label}</Link>
        <button type="button" className="lp-menu-btn" aria-haspopup="dialog" onClick={() => menuRef.current.showModal()}><Menu size={20} aria-hidden="true" />Menu</button>
      </div>

      {/* A <dialog> keeps the keyboard inside it, closes with Esc and gives the focus back, all by itself */}
      <dialog ref={menuRef} className="lp-menu" aria-label="Menu" onClick={(e) => { if (e.target === menuRef.current || e.target.closest("a")) menuRef.current.close(); }}>
        <div>
          <button type="button" className="lp-menu-btn" onClick={() => menuRef.current.close()}><X size={20} aria-hidden="true" />Close</button>
          <nav aria-label="On this page">
            {SECTIONS.map(([id, name]) => <a key={id} href={"#" + id} aria-current={id === here ? "true" : undefined}>{name}</a>)}
          </nav>
          <Link to={top.to} className="btn lp-btn">{top.label}</Link>
        </div>
      </dialog>
    </header>
  );
}

// The id of the section that crosses a line a little above the middle of the screen, or null (in the story)
function useSectionInView() {
  const [here, setHere] = useState(null);
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => {
      for (const e of entries) setHere((before) => (e.isIntersecting ? e.target.id : before === e.target.id ? null : before));
    }, { rootMargin: "-40% 0px -60% 0px" });
    for (const [id] of SECTIONS) watcher.observe(document.getElementById(id));
    return () => watcher.disconnect();
  }, []);
  return here;
}
