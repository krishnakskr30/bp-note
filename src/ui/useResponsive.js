import { useWindowDimensions } from "react-native";

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    narrow: width < 720,
    twoColumns: width >= 640,
  };
}
