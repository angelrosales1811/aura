import { useState } from "react";

export default function Avatar({ src, fallback, className = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const imageSrc = typeof src === "string" ? src.trim() : "";

  return (
    <span className={className} aria-hidden="true">
      {imageSrc && imageSrc !== failedSrc ? (
        <img src={imageSrc} alt="" onError={() => setFailedSrc(imageSrc)} />
      ) : (
        fallback
      )}
    </span>
  );
}
