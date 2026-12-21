import React from "react";
import { pikoAsset } from "../../shared/contracts";

interface PikoBrandMarkProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export const PikoBrandMark: React.FC<PikoBrandMarkProps> = ({
  size = 40,
  className = "",
}) => {
  return (
    <span
      className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-2xl bg-gradient-to-br from-coral-500 via-coral-400 to-mint-400 p-[2px] shadow-sm ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] bg-gradient-to-br from-twilight-900 via-twilight-800 to-twilight-950">
        <img
          src={pikoAsset("icons/sparkles.svg")}
          alt="Piko Space"
          className="piko-pixel h-[58%] w-[58%] object-contain"
          draggable={false}
        />
      </span>
    </span>
  );
};
