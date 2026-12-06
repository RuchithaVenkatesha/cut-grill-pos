import { catalogPhotos } from "../lib/catalog";

export default function CatalogPhoto({ photo, name, className = "" }) {
  const image = catalogPhotos[photo] || catalogPhotos.r1;
  return <div className={`catalog-photo ${className}`} role="img" aria-label={`Photo of ${name}`}>
    <img src={image.atlas} alt="" aria-hidden="true" loading="lazy" style={{ width: `${image.columns * 100}%`, height: `${image.rows * 100}%`, left: `${-image.column * 100}%`, top: `${-image.row * 100}%` }} />
  </div>;
}

export function PhotoSelect({ business, value, name = "photo", label = "Picture" }) {
  return <label>{label}<select name={name} defaultValue={value || (business === "restaurant" ? "r1" : "s1")}>
    {Object.entries(catalogPhotos).filter(([, photo]) => photo.business === business).map(([key, photo]) => <option key={key} value={key}>{photo.name}</option>)}
  </select></label>;
}
