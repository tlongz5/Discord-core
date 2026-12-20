import React from "react";
import { pikoAsset } from "../../shared/contracts";

interface PikoIconProps {
  name: string;
  size?: number;
  className?: string;
  alt?: string;
}

export const PikoIcon: React.FC<PikoIconProps> = ({
  name,
  size = 18,
  className = "",
  alt = "",
}) => {
  return (
    <img
      src={pikoAsset(`icons/${name}.svg`)}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      width={size}
      height={size}
      draggable={false}
      className={`piko-icon inline-block shrink-0 ${className}`}
      style={{ ["--piko-icon-size" as string]: `${size}px`, width: `${size}px`, height: `${size}px` }}
    />
  );
};
