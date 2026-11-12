export default function ProfileAvatar({ profile, size = 40, className = "" }) {
  const letter = (profile?.name || "?").trim().charAt(0).toUpperCase() || "?";
  const style = { width: size, height: size };

  if (profile?.photo) {
    return (
      <img
        className={`profile-avatar ${className}`.trim()}
        src={profile.photo}
        alt=""
        width={size}
        height={size}
        style={style}
        draggable="false"
      />
    );
  }

  return (
    <span
      className={`profile-avatar profile-avatar-fallback ${className}`.trim()}
      style={{
        ...style,
        background: profile?.color || "var(--accent)",
        fontSize: Math.round(size * 0.42),
      }}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}
