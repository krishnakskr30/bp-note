import { unstable_createElement as createElement } from "react-native-web";
import { useTheme } from "../theme";
import { dateToLocalInput, localInputToDate } from "./dateFormat";

/**
 * Web: native <input type="datetime-local" | "date" | "time">.
 * props: mode ("datetime" | "date" | "time"), value (Date), onChange(Date), maximumDate
 */
export function DateTimeField({ mode = "datetime", value, onChange, maximumDate, style, accessibilityLabel }) {
  const { colors, borderWidth } = useTheme();
  const type = mode === "datetime" ? "datetime-local" : mode;
  return createElement("input", {
    type,
    value: dateToLocalInput(value, mode),
    max: maximumDate ? dateToLocalInput(maximumDate, mode) : undefined,
    "aria-label": accessibilityLabel,
    onChange: (e) => {
      const d = localInputToDate(e.target.value, mode, value);
      if (d) onChange?.(d);
    },
    style: [
      {
        color: colors.text,
        backgroundColor: colors.panel2,
        borderColor: colors.control,
        borderWidth,
        borderStyle: "solid",
        borderRadius: 12,
        minHeight: 48,
        boxSizing: "border-box",
        paddingTop: 10,
        paddingBottom: 10,
        paddingLeft: 12,
        paddingRight: 12,
        fontSize: 16,
        fontFamily: "inherit",
        outlineStyle: "none",
      },
      style,
    ],
  });
}
