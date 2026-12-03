import MapPage from "../page";
import "./preview.css";

export const dynamic = "force-dynamic";

export default function LuxuryMapPreview() {
  return (
    <div className="pem-luxury-map-preview">
      <MapPage searchParams={Promise.resolve({})} />
    </div>
  );
}
