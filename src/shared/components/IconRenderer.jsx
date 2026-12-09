import * as LucideIcons from "lucide-react";

import { Folder } from "lucide-react";

function toPascalCase(iconName) {
  return iconName
    ?.split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

export default function IconRenderer({ name, size = 18, strokeWidth = 1.8 }) {
  const componentName = toPascalCase(name);

  const Icon = LucideIcons[componentName] ?? Folder;

  return <Icon size={size} strokeWidth={strokeWidth} />;
}
