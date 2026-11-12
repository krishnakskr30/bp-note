export default function BrandMark({ size = 36, className = "" }) {
  return (
    <img
      src="/icon.png"
      alt=""
      width={size}
      height={size}
      className={`brand-mark ${className}`.trim()}
      draggable="false"
    />
  );
}
