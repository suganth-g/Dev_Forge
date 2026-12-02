import React from 'react';

interface DevForgeLogoProps {
  size?: number;
}

export const DevForgeLogo: React.FC<DevForgeLogoProps> = ({ size = 18 }) => {
  return (
    <img
      src="./devx-logo.jpg"
      alt="DevX tool Logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded object-cover border border-border-subtle shrink-0"
    />
  );
};
