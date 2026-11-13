import { Image } from "react-native";

const brand = require("../../assets/brand.png");

export default function BrandMark({ size = 36, style }) {
  return (
    <Image
      source={brand}
      style={[{ width: size, height: size, borderRadius: Math.round(size * 0.22) }, style]}
      accessibilityIgnoresInvertColors
    />
  );
}
