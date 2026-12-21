// 3D card on the Merge sheet: the 3D-rendered face (same pictures as the photo fallback).
export function Avatar3D({ gender }: { gender: "m" | "f" }) {
  return (
    <span className="avatar-3d" aria-hidden="true">
      <img className="avatar-3d-full" src={gender === "f" ? "/avatar-female.png" : "/avatar-male.png"} alt="" />
    </span>
  );
}
