import { Component, lazy, Suspense } from "react";
import { CircleAlert } from "lucide-react";

// The three drawings of the app, from src/three/. They use a big library (three), so each one is
// loaded only when a page shows it. While it loads, and if it can't be shown, the page still works.
//
//   <ProjectExplorer project={...} buildings={...} units={...} unitPath={(u) => "..."} />
//   <LayoutPreview buildingType="Residential Block" floorCount={8} units={[...]} />
//   <LandPlan areaSqYd={4000} projects={[...]} projectPath={(p) => "..."} />

function loadWhenShown(loader, height) {
  const View = lazy(loader);
  return function LoadedView(props) {
    return (
      <DrawingError>
        <Suspense fallback={<div className="drawing-wait" style={{ height }} role="status"><span>Drawing…</span></div>}>
          <View {...props} />
        </Suspense>
      </DrawingError>
    );
  };
}

export const ProjectExplorer = loadWhenShown(() => import("../three/ProjectExplorer.jsx"), 520);
export const LayoutPreview = loadWhenShown(() => import("../three/LayoutPreview.jsx"), 360);
export const LandPlan = loadWhenShown(() => import("../three/LandPlan.jsx"), 260);

// Catches an error inside a drawing, so a problem there never takes the whole page down.
// (React can only do this with a class component.)
class DrawingError extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="status-msg" role="alert">
        <CircleAlert size={18} aria-hidden="true" />The drawing could not open here. Refresh the page to try again; everything else on it still works.
      </p>
    );
  }
}
